import { NextResponse } from 'next/server';
import {
  decryptGatewaySecrets,
  encryptGatewaySecrets,
  getSupabaseAdminClient,
} from '../../../lib/payment-vault.js';
import { requireAdminAccess } from '../../../lib/admin-auth.js';
import {
  EMAIL_PROVIDER_CATALOG,
  EMAIL_PROVIDER_IDS,
  formatProviderForAdmin,
  sendWithProviderFailover,
} from '../../../lib/email-providers.js';
import {
  DEFAULT_EMAIL_BRAND,
  normalizeBrandProfile,
  normalizeEmail,
  parseContactsCsv,
  renderBrandedEmail,
} from '../../../lib/email-templates.js';
import {
  normalizeContactsPagination,
  normalizeTagName,
  sanitizeContactItems,
} from '../../../lib/contacts-csv.js';
import { computeEmailAnalytics } from '../../../lib/email-tracking.js';
import {
  EMAIL_SEGMENTS,
  contactMatchesSegment,
  isValidSegmentId,
} from '../../../lib/email-segments.js';
import {
  dispatchEmailQueueBatch,
  enrollContactsInFlow,
  loadEmailBrandSettings,
  queueCampaignBlast,
} from '../../../lib/email-flows.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ADMIN_EMAILS = new Set([
  'admin@0machine.com',
  'anouarkharbache@gmail.com',
  'cooldelodxf@gmail.com',
  'jocasisto@gmail.com',
  'anwarreal120@gmail.com',
  'admin@cooldelo.com',
  'anouar@cooldelo.com',
  'anouar.kharbache@gmail.com',
]);

async function requireAdmin(req) {
  const auth = await requireAdminAccess(req, { requireFullAdmin: true });
  if (auth.errorResponse) return auth;
  return {
    supabaseAdmin: auth.supabaseAdmin,
    user: auth.adminUser,
    email: auth.adminUser.email.toLowerCase().trim(),
  };
}

export async function GET(req) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin } = auth;

  try {
    const { searchParams } = new URL(req.url);
    const contactProfileId = String(searchParams.get('contactProfile') || '').trim();

    if (contactProfileId) {
      const { data: contact, error: contactErr } = await supabaseAdmin
        .from('email_contacts')
        .select('id, email, first_name, full_name, source, tags, status, unsubscribed_at, created_at, updated_at')
        .eq('id', contactProfileId)
        .maybeSingle();
      if (contactErr) throw contactErr;
      if (!contact) {
        return NextResponse.json({ error: 'Contact not found.' }, { status: 404 });
      }

      const [{ data: historyRows }, { data: checkoutRows }] = await Promise.all([
        supabaseAdmin
          .from('email_send_queue')
          .select('id, source_type, source_id, step_index, subject, status, scheduled_for, sent_at, provider_used, last_error, attempts, payload, created_at')
          .eq('to_email', contact.email)
          .order('created_at', { ascending: false })
          .limit(40),
        supabaseAdmin
          .from('email_abandoned_checkouts')
          .select('id, checkout_session_id, plan_key, amount_usd, status, recovered_at, created_at')
          .eq('email', contact.email)
          .order('created_at', { ascending: false })
          .limit(15),
      ]);

      const history = (historyRows || []).map((row) => {
        const tracking = row?.payload?.tracking && typeof row.payload.tracking === 'object'
          ? row.payload.tracking
          : {};
        return {
          id: row.id,
          source_type: row.source_type,
          source_id: row.source_id,
          step_index: row.step_index,
          subject: row.subject,
          status: row.status,
          scheduled_for: row.scheduled_for,
          sent_at: row.sent_at,
          provider_used: row.provider_used,
          last_error: row.last_error,
          attempts: row.attempts,
          created_at: row.created_at,
          openedAt: tracking.openedAt || null,
          openCount: Number(tracking.openCount || 0),
          clickedAt: tracking.clickedAt || null,
          clickCount: Number(tracking.clickCount || 0),
          lastClickedUrl: tracking.lastClickedUrl || null,
          attributedRevenueUsd: Number(tracking.attributedRevenueUsd || 0),
        };
      });

      const summary = history.reduce(
        (acc, item) => {
          if (item.status === 'sent') acc.sent += 1;
          if (item.status === 'pending') acc.pending += 1;
          if (item.openedAt || item.openCount > 0) acc.opened += 1;
          if (item.clickedAt || item.clickCount > 0) acc.clicked += 1;
          acc.revenueUsd += Number(item.attributedRevenueUsd || 0);
          return acc;
        },
        { sent: 0, pending: 0, opened: 0, clicked: 0, revenueUsd: 0 }
      );
      summary.revenueUsd = Number(summary.revenueUsd.toFixed(2));

      return NextResponse.json({
        ok: true,
        profile: {
          contact,
          history,
          checkouts: checkoutRows || [],
          summary,
        },
      });
    }

    const search = String(searchParams.get('q') || '').trim().toLowerCase().slice(0, 100);
    const tagFilter = String(searchParams.get('tag') || 'all').trim();
    const rawSegment = String(searchParams.get('segment') || '').trim();
    const segmentFilter = isValidSegmentId(rawSegment) ? rawSegment : '';
    const rawPage = searchParams.get('page');
    const rawPageSize = searchParams.get('pageSize');
    const contactsOnly =
      searchParams.get('contactsOnly') === '1' ||
      searchParams.get('contactsOnly') === 'true';
    const { page, pageSize, from, to } = normalizeContactsPagination({
      page: rawPage,
      pageSize: rawPageSize,
    });
    const nowIso = new Date().toISOString();

    const loadSegmentContactsPage = async (segId, pageNum, sizeNum) => {
      let analyticsSets = { engagedEmails30d: new Set(), emailedEmails: new Set() };
      if (segId === 'engaged_30d' || segId === 'never_emailed') {
        const { data: sentRows } = await supabaseAdmin
          .from('email_send_queue')
          .select('to_email, status, payload')
          .eq('status', 'sent')
          .order('sent_at', { ascending: false })
          .limit(5000);
        const roll = computeEmailAnalytics(sentRows || []);
        analyticsSets = {
          engagedEmails30d: roll.engagedEmails30d,
          emailedEmails: roll.emailedEmails,
        };
      }

      const matched = [];
      let cursor = 0;
      const SCAN_SIZE = 1000;
      while (cursor < 50000) {
        let q = supabaseAdmin
          .from('email_contacts')
          .select('id, email, first_name, full_name, source, tags, status, unsubscribed_at, created_at')
          .eq('status', 'subscribed')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(cursor, cursor + SCAN_SIZE - 1);
        if (search) q = q.ilike('email', `%${search}%`);
        const { data: chunk, error: chunkErr } = await q;
        if (chunkErr) throw chunkErr;
        if (!chunk || chunk.length === 0) break;
        for (const row of chunk) {
          if (contactMatchesSegment(row, segId, analyticsSets)) {
            matched.push(row);
          }
        }
        if (chunk.length < SCAN_SIZE) break;
        cursor += SCAN_SIZE;
      }

      const pagination = normalizeContactsPagination({
        page: pageNum,
        pageSize: sizeNum,
        totalCount: matched.length,
      });
      return {
        rows: matched.slice(pagination.from, pagination.to + 1),
        pagination,
      };
    };

    const buildContactsQuery = (fromIdx, toIdx) => {
      let q = supabaseAdmin
        .from('email_contacts')
        .select(
          'id, email, first_name, full_name, source, tags, status, unsubscribed_at, created_at',
          { count: 'exact' }
        )
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(fromIdx, toIdx);
      if (search) {
        q = q.ilike('email', `%${search}%`);
      }
      if (tagFilter && tagFilter !== 'all') {
        q = q.contains('tags', [tagFilter]);
      }
      return q;
    };

    if (contactsOnly) {
      if (segmentFilter) {
        const segRes = await loadSegmentContactsPage(segmentFilter, page, pageSize);
        return NextResponse.json({
          ok: true,
          contacts: segRes.rows,
          contactsPagination: segRes.pagination,
        });
      }
      const { data: rows, count, error } = await buildContactsQuery(from, to);
      if (error) throw error;
      const safeCount = count || 0;
      const contactsPagination = normalizeContactsPagination({
        page,
        pageSize,
        totalCount: safeCount,
      });
      let finalRows = rows || [];
      if (contactsPagination.page !== page && safeCount > 0) {
        const { data: clampedRows, error: clampedErr } = await buildContactsQuery(
          contactsPagination.from,
          contactsPagination.to
        );
        if (clampedErr) throw clampedErr;
        finalRows = clampedRows || [];
      }
      return NextResponse.json({
        ok: true,
        contacts: finalRows,
        contactsPagination,
      });
    }

    const contactsQuery = buildContactsQuery(from, to);

    const [
      { data: providerRows },
      { data: flowRows },
      { data: campaignRows },
      { data: checkoutRows },
      { data: contactsRows, count: filteredContactsCount },
      { data: queueLogs },
      { data: sentAnalyticsRows },
      { count: totalContacts },
      { count: subscribedContacts },
      { count: unsubscribedContacts },
      { count: pendingQueueCount },
      { count: dueQueueCount },
      { count: sentQueueCount },
      { count: failedQueueCount },
      { data: recoveredAmountRows },
      { count: openCheckoutsCount },
      { data: brandRow },
    ] = await Promise.all([
      supabaseAdmin.from('email_providers').select('*').order('priority', { ascending: true }),
      supabaseAdmin.from('email_flows').select('*').order('id', { ascending: true }),
      supabaseAdmin.from('email_campaigns').select('*').order('created_at', { ascending: false }).limit(25),
      supabaseAdmin.from('email_abandoned_checkouts').select('*').order('created_at', { ascending: false }).limit(30),
      contactsQuery,
      supabaseAdmin
        .from('email_send_queue')
        .select('id, to_email, source_type, source_id, step_index, subject, status, scheduled_for, sent_at, provider_used, last_error, attempts')
        .order('created_at', { ascending: false })
        .limit(40),
      supabaseAdmin
        .from('email_send_queue')
        .select('source_type, source_id, status, to_email, sent_at, payload')
        .eq('status', 'sent')
        .order('sent_at', { ascending: false })
        .limit(5000),
      supabaseAdmin.from('email_contacts').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('email_contacts').select('*', { count: 'exact', head: true }).eq('status', 'subscribed'),
      supabaseAdmin.from('email_contacts').select('*', { count: 'exact', head: true }).neq('status', 'subscribed'),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('status', 'pending').lte('scheduled_for', nowIso),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('status', 'sent'),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('status', 'failed'),
      supabaseAdmin.from('email_abandoned_checkouts').select('amount_usd').eq('status', 'recovered'),
      supabaseAdmin.from('email_abandoned_checkouts').select('*', { count: 'exact', head: true }).in('status', ['open', 'expired']),
      supabaseAdmin.from('email_brand_settings').select('*').eq('id', 'default').maybeSingle(),
    ]);

    const emailAnalytics = computeEmailAnalytics(sentAnalyticsRows || []);
    const segmentCountsMap = new Map(EMAIL_SEGMENTS.map((s) => [s.id, 0]));

    const tagStatsMap = new Map();
    let tagPageFrom = 0;
    const TAG_PAGE_SIZE = 1000;
    while (tagPageFrom < 50000) {
      const { data: tagRows, error: tagErr } = await supabaseAdmin
        .from('email_contacts')
        .select('email, tags, status')
        .range(tagPageFrom, tagPageFrom + TAG_PAGE_SIZE - 1);
      if (tagErr || !tagRows || tagRows.length === 0) break;
      for (const row of tagRows) {
        const isSubscribed = row.status === 'subscribed';
        for (const t of row.tags || []) {
          if (!t) continue;
          const prev = tagStatsMap.get(t) || { tag: t, total: 0, subscribed: 0 };
          prev.total += 1;
          if (isSubscribed) prev.subscribed += 1;
          tagStatsMap.set(t, prev);
        }
        if (isSubscribed) {
          for (const seg of EMAIL_SEGMENTS) {
            if (contactMatchesSegment(row, seg.id, emailAnalytics)) {
              segmentCountsMap.set(seg.id, (segmentCountsMap.get(seg.id) || 0) + 1);
            }
          }
        }
      }
      if (tagRows.length < TAG_PAGE_SIZE) break;
      tagPageFrom += TAG_PAGE_SIZE;
    }

    const segments = EMAIL_SEGMENTS.map((s) => ({
      ...s,
      count: segmentCountsMap.get(s.id) || 0,
    }));

    const defaultTags = ['past_buyer', 'free_100_designs', 'checkout_lead', 'paid_customer'];
    const tagSet = new Set(defaultTags);
    for (const c of contactsRows || []) {
      for (const t of c.tags || []) {
        if (t) tagSet.add(t);
      }
    }
    for (const t of tagStatsMap.keys()) {
      tagSet.add(t);
    }

    const tagCounts = Array.from(tagStatsMap.values()).sort((a, b) =>
      a.tag.localeCompare(b.tag, undefined, { numeric: true })
    );
    const sortedTags = Array.from(tagSet).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );

    const recoveredRevenueUsd = (recoveredAmountRows || []).reduce(
      (sum, row) => sum + Number(row.amount_usd || 0),
      0
    );

    let finalContactsRows = contactsRows || [];
    let finalContactsPagination = normalizeContactsPagination({
      page,
      pageSize,
      totalCount: filteredContactsCount || 0,
    });
    if (segmentFilter) {
      const segRes = await loadSegmentContactsPage(segmentFilter, page, pageSize);
      finalContactsRows = segRes.rows;
      finalContactsPagination = segRes.pagination;
    } else if (finalContactsPagination.page !== page && (filteredContactsCount || 0) > 0) {
      const { data: clampedRows, error: clampedErr } = await buildContactsQuery(
        finalContactsPagination.from,
        finalContactsPagination.to
      );
      if (clampedErr) throw clampedErr;
      finalContactsRows = clampedRows || [];
    }

    return NextResponse.json({
      ok: true,
      providers: (providerRows || []).map(formatProviderForAdmin),
      flows: flowRows || [],
      campaigns: campaignRows || [],
      abandonedCheckouts: checkoutRows || [],
      contacts: finalContactsRows,
      contactsPagination: finalContactsPagination,
      tags: sortedTags,
      tagCounts,
      segments,
      analytics: {
        overall: emailAnalytics.overall,
        byFlow: emailAnalytics.byFlow,
        byCampaign: emailAnalytics.byCampaign,
      },
      recentLogs: queueLogs || [],
      brand: brandRow ? normalizeBrandProfile(brandRow) : { ...DEFAULT_EMAIL_BRAND },
      stats: {
        totalContacts: totalContacts || 0,
        subscribedContacts: subscribedContacts || 0,
        unsubscribedContacts: unsubscribedContacts || 0,
        pendingQueueCount: pendingQueueCount || 0,
        dueQueueCount: dueQueueCount || 0,
        sentQueueCount: sentQueueCount || 0,
        failedQueueCount: failedQueueCount || 0,
        openCheckoutsCount: openCheckoutsCount || 0,
        recoveredCount: (recoveredAmountRows || []).length,
        recoveredRevenueUsd: Number(recoveredRevenueUsd.toFixed(2)),
      },
    });
  } catch (err) {
    console.error('[ADMIN EMAIL GET ERROR]:', err?.message || err);
    return NextResponse.json({ error: 'Failed to load Email Studio data.' }, { status: 500 });
  }
}

export async function POST(req) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin, email: adminEmail } = auth;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const action = String(body?.action || '').trim();

  try {
    if (action === 'save_provider') {
      const id = String(body.id || '').trim();
      if (!EMAIL_PROVIDER_IDS.includes(id)) {
        return NextResponse.json({ error: 'Invalid email provider ID.' }, { status: 400 });
      }

      const { data: existing } = await supabaseAdmin
        .from('email_providers')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      const existingSecrets = existing?.encrypted_secrets
        ? decryptGatewaySecrets(existing.encrypted_secrets)
        : {};
      const nextSecrets = { ...existingSecrets };
      const incomingSecrets = body.secrets && typeof body.secrets === 'object' ? body.secrets : {};
      const catalog = EMAIL_PROVIDER_CATALOG[id];

      for (const field of catalog.secretFields || []) {
        const val = incomingSecrets[field.key];
        if (typeof val === 'string' && val.trim() && !val.startsWith('••••')) {
          nextSecrets[field.key] = val.trim();
        }
      }

      const isActive = Boolean(body.isActive);
      const enabled = isActive ? true : Boolean(body.enabled);
      const dailyLimit = Math.max(1, Math.min(50000, Number(body.dailyLimit) || existing?.daily_limit || 1000));
      const priority = Math.max(1, Math.min(99, Number(body.priority) || existing?.priority || 10));
      const fromEmail = normalizeEmail(body.fromEmail) || existing?.from_email || '0machine@cooldelo.com';
      const fromName = String(body.fromName || existing?.from_name || '0Machine · Cut').trim().slice(0, 80);
      const replyTo = body.replyTo ? normalizeEmail(body.replyTo) : null;
      const publicConfig = {
        ...(existing?.public_config || {}),
        ...(body.publicConfig && typeof body.publicConfig === 'object' ? body.publicConfig : {}),
      };

      if (isActive) {
        await supabaseAdmin.from('email_providers').update({ is_active: false }).neq('id', id);
      }

      const { data: updated, error: updateErr } = await supabaseAdmin
        .from('email_providers')
        .update({
          enabled,
          is_active: isActive,
          priority,
          daily_limit: dailyLimit,
          from_email: fromEmail,
          from_name: fromName,
          reply_to: replyTo,
          public_config: publicConfig,
          encrypted_secrets: Object.keys(nextSecrets).length > 0 ? encryptGatewaySecrets(nextSecrets) : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();

      if (updateErr) throw updateErr;
      return NextResponse.json({ ok: true, provider: formatProviderForAdmin(updated) });
    }

    if (action === 'save_brand_settings') {
      const normalized = normalizeBrandProfile(body.brand || body);
      const { data: saved, error: brandErr } = await supabaseAdmin
        .from('email_brand_settings')
        .upsert(
          {
            id: 'default',
            company_name: normalized.companyName,
            brand_name: normalized.brandName,
            tagline: normalized.tagline,
            address_line1: normalized.addressLine1,
            address_line2: normalized.addressLine2,
            support_email: normalized.supportEmail,
            support_phone: normalized.supportPhone,
            whatsapp_url: normalized.whatsappUrl,
            whatsapp_label: normalized.whatsappLabel,
            website_url: normalized.websiteUrl,
            show_ceo_signature: normalized.showCeoSignature,
            ceo_signoff: normalized.ceoSignoff,
            ceo_name: normalized.ceoName,
            ceo_title: normalized.ceoTitle,
            ceo_note: normalized.ceoNote,
            love_line: normalized.loveLine,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();
      if (brandErr) throw brandErr;
      return NextResponse.json({ ok: true, brand: normalizeBrandProfile(saved) });
    }

    if (action === 'test_provider') {
      const id = String(body.id || '').trim();
      const targetEmail = normalizeEmail(body.toEmail) || adminEmail;
      if (!EMAIL_PROVIDER_IDS.includes(id)) {
        return NextResponse.json({ error: 'Invalid provider ID.' }, { status: 400 });
      }

      const brand = await loadEmailBrandSettings(supabaseAdmin);
      const rendered = renderBrandedEmail({
        subject: `[Test] 0Machine Email Studio — ${id.toUpperCase()}`,
        previewText: 'Your email provider connection is live.',
        badge: 'PROVIDER TEST',
        headline: `Test email delivered via ${EMAIL_PROVIDER_CATALOG[id].displayName}`,
        bodyParagraphs: [
          `This is a live test sent from 0Machine Email Studio using ${EMAIL_PROVIDER_CATALOG[id].displayName}.`,
          'If you can read this in your inbox, SPF/DKIM and API authentication are working cleanly.',
        ],
        ctaLabel: 'Open Admin Console →',
        ctaUrl: 'https://www.0machine.com/admin?tab=email_studio',
        firstName: 'Anouar',
        toEmail: targetEmail,
        brand,
      });

      const sendRes = await sendWithProviderFailover(
        supabaseAdmin,
        {
          toEmail: targetEmail,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          unsubscribeUrl: rendered.unsubscribeUrl,
        },
        { preferredProviderId: id }
      );

      await supabaseAdmin
        .from('email_providers')
        .update({
          last_test_at: new Date().toISOString(),
          last_test_ok: Boolean(sendRes.ok),
          last_error: sendRes.ok ? null : String(sendRes.error || 'test_failed').slice(0, 300),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (!sendRes.ok) {
        return NextResponse.json({ ok: false, error: sendRes.error || 'Provider test failed.' }, { status: 502 });
      }
      return NextResponse.json({ ok: true, provider: sendRes.provider, messageId: sendRes.messageId, toEmail: targetEmail });
    }

    if (action === 'import_contacts') {
      const topLevelTag = body.tag ? normalizeTagName(body.tag, '') : '';
      const parsed = Array.isArray(body.contacts)
        ? sanitizeContactItems(body.contacts)
        : parseContactsCsv(String(body.csvText || ''));

      if (parsed.contacts.length === 0) {
        return NextResponse.json(
          { error: 'No valid email addresses found in the uploaded CSV or text.' },
          { status: 400 }
        );
      }

      const existingStatusMap = new Map();
      const LOOKUP_CHUNK = 100;
      for (let i = 0; i < parsed.contacts.length; i += LOOKUP_CHUNK) {
        const emailSlice = parsed.contacts.slice(i, i + LOOKUP_CHUNK).map((c) => c.email);
        const { data: existingRows, error: selectErr } = await supabaseAdmin
          .from('email_contacts')
          .select('email, tags, status')
          .in('email', emailSlice);
        if (selectErr) throw selectErr;
        for (const r of existingRows || []) {
          existingStatusMap.set(r.email, r);
        }
      }

      const usedTags = new Set();
      let importedCount = 0;
      const UPSERT_CHUNK = 250;
      const nowIso = new Date().toISOString();
      for (let i = 0; i < parsed.contacts.length; i += UPSERT_CHUNK) {
        const chunk = parsed.contacts.slice(i, i + UPSERT_CHUNK).map((c) => {
          const prev = existingStatusMap.get(c.email);
          const itemTags = Array.isArray(c.tags) ? c.tags : [];
          const mergedSet = new Set([
            ...(prev?.tags || []),
            ...itemTags,
            ...(topLevelTag ? [topLevelTag] : []),
          ]);
          if (mergedSet.size === 0) {
            mergedSet.add('past_buyer');
          }
          for (const t of itemTags) usedTags.add(t);
          if (topLevelTag) usedTags.add(topLevelTag);
          const mergedTags = Array.from(mergedSet).slice(0, 20);
          return {
            email: c.email,
            first_name: c.first_name,
            full_name: c.full_name,
            source: 'csv_import',
            tags: mergedTags,
            status: prev?.status || 'subscribed',
            updated_at: nowIso,
          };
        });
        const { error: upsertErr } = await supabaseAdmin
          .from('email_contacts')
          .upsert(chunk, { onConflict: 'email' });
        if (upsertErr) throw upsertErr;
        importedCount += chunk.length;
      }

      return NextResponse.json({
        ok: true,
        importedCount,
        invalidCount: parsed.invalidCount,
        duplicateCount: parsed.duplicateCount,
        tag: topLevelTag || Array.from(usedTags)[0] || 'past_buyer',
        groupsCount: usedTags.size,
      });
    }

    if (action === 'update_contact_status') {
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      if (!id || !['subscribed', 'unsubscribed', 'bounced', 'complained'].includes(status)) {
        return NextResponse.json({ error: 'Invalid contact update request.' }, { status: 400 });
      }
      const { error: upErr } = await supabaseAdmin
        .from('email_contacts')
        .update({
          status,
          unsubscribed_at: status === 'unsubscribed' ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);
      if (upErr) throw upErr;
      return NextResponse.json({ ok: true });
    }

    if (action === 'update_contact_tags') {
      const id = String(body.id || '').trim();
      const rawTags = Array.isArray(body.tags) ? body.tags : [];
      if (!id) {
        return NextResponse.json({ error: 'Missing contact ID.' }, { status: 400 });
      }
      const cleanTags = Array.from(
        new Set(rawTags.map((t) => normalizeTagName(t, '')).filter(Boolean))
      ).slice(0, 20);
      const { data: updated, error: tagUpErr } = await supabaseAdmin
        .from('email_contacts')
        .update({ tags: cleanTags, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('id, tags')
        .single();
      if (tagUpErr) throw tagUpErr;
      return NextResponse.json({ ok: true, contact: updated });
    }

    if (action === 'delete_contact') {
      const id = String(body.id || '').trim();
      if (!id) return NextResponse.json({ error: 'Missing contact ID.' }, { status: 400 });
      const { error: delErr } = await supabaseAdmin.from('email_contacts').delete().eq('id', id);
      if (delErr) throw delErr;
      return NextResponse.json({ ok: true });
    }

    if (action === 'save_flow') {
      const id = String(body.id || '').trim();
      if (!id) return NextResponse.json({ error: 'Missing flow ID.' }, { status: 400 });
      const updatePayload = { updated_at: new Date().toISOString() };
      if (typeof body.enabled === 'boolean') updatePayload.enabled = body.enabled;
      if (Array.isArray(body.steps)) updatePayload.steps = body.steps;
      if (typeof body.name === 'string' && body.name.trim()) updatePayload.name = body.name.trim().slice(0, 120);

      const { data: updated, error: flowErr } = await supabaseAdmin
        .from('email_flows')
        .update(updatePayload)
        .eq('id', id)
        .select('*')
        .single();
      if (flowErr) throw flowErr;
      return NextResponse.json({ ok: true, flow: updated });
    }

    if (action === 'update_flow_step') {
      const flowId = String(body.flowId || '').trim();
      const stepIndex = Math.floor(Number(body.stepIndex));
      const patch = body.patch && typeof body.patch === 'object' ? body.patch : null;
      if (!flowId || !Number.isFinite(stepIndex) || stepIndex < 0 || !patch) {
        return NextResponse.json({ error: 'Invalid flow step update request.' }, { status: 400 });
      }
      const { data: existingFlow, error: loadErr } = await supabaseAdmin
        .from('email_flows')
        .select('id, steps')
        .eq('id', flowId)
        .maybeSingle();
      if (loadErr) throw loadErr;
      if (!existingFlow || !Array.isArray(existingFlow.steps) || stepIndex >= existingFlow.steps.length) {
        return NextResponse.json({ error: 'Flow or step not found.' }, { status: 404 });
      }
      const nextSteps = existingFlow.steps.map((step, idx) =>
        idx === stepIndex ? { ...step, ...patch } : step
      );
      const { data: updatedFlow, error: saveErr } = await supabaseAdmin
        .from('email_flows')
        .update({ steps: nextSteps, updated_at: new Date().toISOString() })
        .eq('id', flowId)
        .select('*')
        .single();
      if (saveErr) throw saveErr;
      return NextResponse.json({ ok: true, flow: updatedFlow });
    }

    if (action === 'enroll_flow') {
      const flowId = String(body.flowId || '').trim();
      const tag = String(body.tag || 'all').trim();
      const dailyCap = Number(body.dailyCap) || 200;
      const splitDays = Number(body.splitDays) || 0;
      const smartSendHours =
        body.smartSendHours !== undefined ? Number(body.smartSendHours) : 24;
      const exitOnPaid = body.exitOnPaid !== undefined ? Boolean(body.exitOnPaid) : true;
      const result = await enrollContactsInFlow(supabaseAdmin, {
        flowId,
        tag,
        dailyCap,
        splitDays,
        smartSendHours,
        exitOnPaid,
      });
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json(result);
    }

    if (action === 'send_test_email') {
      const targetEmail = normalizeEmail(body.toEmail) || adminEmail;
      const draft = body.draft && typeof body.draft === 'object' ? body.draft : {};
      const brand = body.brand
        ? normalizeBrandProfile(body.brand)
        : await loadEmailBrandSettings(supabaseAdmin);
      const rendered = renderBrandedEmail({
        subject: `[TEST] ${draft.subject || '0Machine Email Preview'}`,
        previewText: draft.previewText || '',
        badge: draft.badge || '0MACHINE PREVIEW',
        headline: draft.headline || '0Machine Email Preview',
        bodyParagraphs: draft.bodyParagraphs || [],
        ctaLabel: draft.ctaLabel || 'Open 0Machine →',
        ctaUrl: draft.ctaUrl || 'https://app.0machine.com',
        firstName: 'Anouar',
        toEmail: targetEmail,
        brand,
      });

      const sendRes = await sendWithProviderFailover(supabaseAdmin, {
        toEmail: targetEmail,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        unsubscribeUrl: rendered.unsubscribeUrl,
      });

      if (!sendRes.ok) {
        return NextResponse.json({ ok: false, error: sendRes.error || 'Could not send test email.' }, { status: 502 });
      }
      return NextResponse.json({ ok: true, provider: sendRes.provider, messageId: sendRes.messageId, toEmail: targetEmail });
    }

    if (action === 'create_campaign') {
      const name = String(body.name || '').trim().slice(0, 120);
      const subject = String(body.subject || '').trim().slice(0, 160);
      const headline = String(body.headline || subject).trim().slice(0, 180);
      if (!name || !subject) {
        return NextResponse.json({ error: 'Campaign name and subject are required.' }, { status: 400 });
      }

      const paragraphs = Array.isArray(body.bodyParagraphs)
        ? body.bodyParagraphs.map((p) => String(p || '').trim()).filter(Boolean)
        : String(body.bodyParagraphs || '')
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean);

      const { data: created, error: cErr } = await supabaseAdmin
        .from('email_campaigns')
        .insert({
          name,
          target_tag: String(body.targetTag || 'all').trim() || 'all',
          subject,
          preview_text: String(body.previewText || '').trim().slice(0, 200),
          badge: String(body.badge || '0MACHINE OFFER').trim().toUpperCase().slice(0, 40),
          headline,
          body_paragraphs: paragraphs,
          cta_label: String(body.ctaLabel || 'Open 0Machine →').trim().slice(0, 80),
          cta_url: String(body.ctaUrl || 'https://www.0machine.com/#pricing').trim(),
          status: 'draft',
        })
        .select('*')
        .single();

      if (cErr) throw cErr;
      return NextResponse.json({ ok: true, campaign: created });
    }

    if (action === 'queue_campaign') {
      const campaignId = String(body.campaignId || '').trim();
      const dailyCap = Number(body.dailyCap) || 200;
      const splitDays = Number(body.splitDays) || 0;
      const smartSendHours =
        body.smartSendHours !== undefined ? Number(body.smartSendHours) : 24;
      const result = await queueCampaignBlast(supabaseAdmin, {
        campaignId,
        dailyCap,
        splitDays,
        smartSendHours,
      });
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json(result);
    }

    if (action === 'dispatch_batch') {
      const batchSize = Math.max(1, Math.min(80, Number(body.batchSize) || 25));
      const result = await dispatchEmailQueueBatch(supabaseAdmin, { batchSize });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: `Unknown Email Studio action: ${action}` }, { status: 400 });
  } catch (err) {
    console.error(`[ADMIN EMAIL POST ${action} ERROR]:`, err?.message || err);
    return NextResponse.json({ error: err?.message || 'Email Studio action failed.' }, { status: 500 });
  }
}
