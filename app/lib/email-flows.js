import { normalizeBrandProfile, normalizeEmail, renderBrandedEmail } from './email-templates.js';
import { sendWithProviderFailover } from './email-providers.js';

export async function loadEmailBrandSettings(supabaseAdmin) {
  if (!supabaseAdmin) return normalizeBrandProfile({});
  try {
    const { data, error } = await supabaseAdmin
      .from('email_brand_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();
    if (error) {
      console.warn('[EMAIL BRAND] Using default brand settings:', error.message);
      return normalizeBrandProfile({});
    }
    return normalizeBrandProfile(data || {});
  } catch (err) {
    console.warn('[EMAIL BRAND] Using default brand settings:', err?.message || err);
    return normalizeBrandProfile({});
  }
}

const INSERT_CHUNK_SIZE = 500;

export const DEFAULT_EMAIL_FLOWS = [
  {
    id: 'past_buyers_launch',
    name: 'Past Buyers Launch Flow (4 Emails)',
    description: 'Warm 10-day launch sequence for your 4,000 past buyers introducing 0Machine Studio, Nesting, LaserAI, and a VIP offer.',
    trigger_type: 'manual_enroll',
  },
  {
    id: 'abandoned_checkout',
    name: 'Abandoned Checkout Recovery (3 Emails)',
    description: 'Automatic Stripe recovery sequence (+1h, +24h, +72h). Cancels instantly if the customer completes payment.',
    trigger_type: 'abandoned_checkout',
  },
  {
    id: 'welcome_onboarding',
    name: 'Welcome Onboarding (2 Emails)',
    description: 'Friendly onboarding sequence introducing new makers to 0Machine tools and Cut the Beaver.',
    trigger_type: 'signup',
  },
];

async function upsertContactTags(supabaseAdmin, { email, firstName = null, fullName = null, source = 'checkout', addTags = [] }) {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;

  const { data: existing } = await supabaseAdmin
    .from('email_contacts')
    .select('id, tags, status, first_name, full_name')
    .eq('email', normalized)
    .maybeSingle();

  const mergedTags = Array.from(new Set([...(existing?.tags || []), ...addTags].filter(Boolean)));

  if (existing) {
    const { data: updated } = await supabaseAdmin
      .from('email_contacts')
      .update({
        tags: mergedTags,
        first_name: existing.first_name || firstName || null,
        full_name: existing.full_name || fullName || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select('id, status')
      .single();
    return updated;
  }

  const { data: inserted } = await supabaseAdmin
    .from('email_contacts')
    .insert({
      email: normalized,
      first_name: firstName || null,
      full_name: fullName || null,
      source,
      tags: mergedTags,
      status: 'subscribed',
    })
    .select('id, status')
    .single();
  return inserted;
}

export async function recordCheckoutAttempt(supabaseAdmin, {
  sessionId,
  userId = null,
  email,
  planKey = 'pro_monthly',
  amountUsd = 0,
  checkoutUrl = '',
}) {
  const normalized = normalizeEmail(email);
  if (!sessionId || !normalized) return { ok: false, skipped: true };

  const nowIso = new Date().toISOString();
  await supabaseAdmin.from('email_abandoned_checkouts').upsert(
    {
      checkout_session_id: String(sessionId),
      user_id: userId || null,
      email: normalized,
      plan_key: String(planKey || 'pro_monthly'),
      amount_usd: Number(amountUsd || 0),
      checkout_url: checkoutUrl || null,
      status: 'open',
      updated_at: nowIso,
    },
    { onConflict: 'checkout_session_id' }
  );

  const contact = await upsertContactTags(supabaseAdmin, {
    email: normalized,
    source: 'stripe_checkout',
    addTags: ['checkout_lead'],
  });

  if (contact && contact.status !== 'subscribed') {
    return { ok: true, queued: 0, skipped: 'unsubscribed' };
  }

  const { data: flow } = await supabaseAdmin
    .from('email_flows')
    .select('*')
    .eq('id', 'abandoned_checkout')
    .maybeSingle();

  if (!flow || !flow.enabled || !Array.isArray(flow.steps) || flow.steps.length === 0) {
    return { ok: true, queued: 0, skipped: 'flow_disabled' };
  }

  const nowMs = Date.now();
  const rows = flow.steps.map((step, stepIndex) => {
    const delayHours = Math.max(0.25, Number(step.delayHours ?? (stepIndex === 0 ? 1 : stepIndex === 1 ? 24 : 72)));
    const scheduledFor = new Date(nowMs + delayHours * 60 * 60 * 1000).toISOString();
    return {
      dedupe_key: `abandoned:${sessionId}:step:${stepIndex}`,
      contact_id: contact?.id || null,
      to_email: normalized,
      source_type: 'abandoned_checkout',
      source_id: String(sessionId),
      step_index: stepIndex,
      subject: String(step.subject || 'Complete your 0Machine upgrade'),
      preview_text: String(step.previewText || ''),
      payload: {
        badge: step.badge || 'CHECKOUT REMINDER',
        headline: step.headline || 'Cut saved your spot at the workbench',
        bodyParagraphs: Array.isArray(step.bodyParagraphs) ? step.bodyParagraphs : [],
        ctaLabel: step.ctaLabel || 'Complete My Upgrade →',
        ctaUrl: checkoutUrl || step.ctaUrl || 'https://www.0machine.com/#pricing',
        firstName: '',
        planKey,
        amountUsd: Number(amountUsd || 0),
      },
      status: 'pending',
      scheduled_for: scheduledFor,
    };
  });

  const { error: queueErr } = await supabaseAdmin
    .from('email_send_queue')
    .upsert(rows, { onConflict: 'dedupe_key', ignoreDuplicates: true });

  if (queueErr) {
    console.warn('[EMAIL FLOWS] Abandoned queue insert warning:', queueErr.message);
    return { ok: false, error: queueErr.message };
  }

  return { ok: true, queued: rows.length };
}

export async function markCheckoutRecovered(supabaseAdmin, { sessionId = '', email = '' }) {
  const nowIso = new Date().toISOString();
  const normalized = normalizeEmail(email);

  if (sessionId) {
    await supabaseAdmin
      .from('email_abandoned_checkouts')
      .update({ status: 'recovered', recovered_at: nowIso, updated_at: nowIso })
      .eq('checkout_session_id', String(sessionId))
      .in('status', ['open', 'expired']);

    await supabaseAdmin
      .from('email_send_queue')
      .update({ status: 'cancelled' })
      .eq('source_type', 'abandoned_checkout')
      .eq('source_id', String(sessionId))
      .eq('status', 'pending');
  }

  if (normalized) {
    await supabaseAdmin
      .from('email_abandoned_checkouts')
      .update({ status: 'recovered', recovered_at: nowIso, updated_at: nowIso })
      .eq('email', normalized)
      .in('status', ['open', 'expired']);

    await supabaseAdmin
      .from('email_send_queue')
      .update({ status: 'cancelled' })
      .eq('source_type', 'abandoned_checkout')
      .eq('to_email', normalized)
      .eq('status', 'pending');

    await upsertContactTags(supabaseAdmin, {
      email: normalized,
      source: 'stripe_purchase',
      addTags: ['paid_customer'],
    });
  }

  return { ok: true };
}

export async function handleCheckoutExpired(supabaseAdmin, { sessionId = '', email = '' }) {
  const nowIso = new Date().toISOString();
  if (sessionId) {
    await supabaseAdmin
      .from('email_abandoned_checkouts')
      .update({ status: 'expired', updated_at: nowIso })
      .eq('checkout_session_id', String(sessionId))
      .eq('status', 'open');

    await supabaseAdmin
      .from('email_send_queue')
      .update({ scheduled_for: nowIso })
      .eq('source_type', 'abandoned_checkout')
      .eq('source_id', String(sessionId))
      .eq('step_index', 0)
      .eq('status', 'pending');
  } else if (email) {
    const normalized = normalizeEmail(email);
    if (normalized) {
      await supabaseAdmin
        .from('email_abandoned_checkouts')
        .update({ status: 'expired', updated_at: nowIso })
        .eq('email', normalized)
        .eq('status', 'open');
    }
  }
  return { ok: true };
}

async function fetchAllSubscribedContacts(supabaseAdmin, tag = 'all') {
  const all = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    let query = supabaseAdmin
      .from('email_contacts')
      .select('id, email, first_name, full_name, tags')
      .eq('status', 'subscribed')
      .order('created_at', { ascending: true })
      .range(from, from + pageSize - 1);

    if (tag && tag !== 'all') {
      query = query.contains('tags', [tag]);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export async function enrollContactsInFlow(supabaseAdmin, { flowId, tag = 'all', dailyCap = 500 }) {
  const { data: flow, error: flowErr } = await supabaseAdmin
    .from('email_flows')
    .select('*')
    .eq('id', flowId)
    .maybeSingle();

  if (flowErr || !flow) {
    return { ok: false, error: 'Flow not found.' };
  }

  const steps = Array.isArray(flow.steps) ? flow.steps : [];
  if (steps.length === 0) {
    return { ok: false, error: 'Flow has no email steps.' };
  }

  const contacts = await fetchAllSubscribedContacts(supabaseAdmin, tag);
  if (contacts.length === 0) {
    return { ok: false, error: 'No subscribed contacts match the selected tag.' };
  }

  const safeCap = Math.max(10, Math.min(50000, Number(dailyCap) || 500));
  const nowMs = Date.now();
  const queueRows = [];

  for (let i = 0; i < contacts.length; i += 1) {
    const contact = contacts[i];
    const dayOffset = Math.floor(i / safeCap);
    for (let s = 0; s < steps.length; s += 1) {
      const step = steps[s];
      const stepHours = Math.max(0, Number(step.delayHours || 0));
      const scheduledFor = new Date(nowMs + (dayOffset * 24 + stepHours) * 60 * 60 * 1000).toISOString();
      queueRows.push({
        dedupe_key: `flow:${flowId}:${contact.email}:step:${s}`,
        contact_id: contact.id,
        to_email: contact.email,
        source_type: 'flow',
        source_id: flowId,
        step_index: s,
        subject: String(step.subject || flow.name),
        preview_text: String(step.previewText || ''),
        payload: {
          badge: step.badge || '0MACHINE WORKSHOP',
          headline: step.headline || flow.name,
          bodyParagraphs: Array.isArray(step.bodyParagraphs) ? step.bodyParagraphs : [],
          ctaLabel: step.ctaLabel || 'Open 0Machine →',
          ctaUrl: step.ctaUrl || 'https://app.0machine.com',
          firstName: contact.first_name || '',
        },
        status: 'pending',
        scheduled_for: scheduledFor,
      });
    }
  }

  let queuedRows = 0;
  for (let i = 0; i < queueRows.length; i += INSERT_CHUNK_SIZE) {
    const chunk = queueRows.slice(i, i + INSERT_CHUNK_SIZE);
    const { error: upsertErr } = await supabaseAdmin
      .from('email_send_queue')
      .upsert(chunk, { onConflict: 'dedupe_key', ignoreDuplicates: true });
    if (upsertErr) {
      throw upsertErr;
    }
    queuedRows += chunk.length;
  }

  const estimatedDays = Math.ceil(contacts.length / safeCap);
  return {
    ok: true,
    contactsCount: contacts.length,
    stepsCount: steps.length,
    queuedRows,
    dailyCap: safeCap,
    estimatedDays,
  };
}

export async function queueCampaignBlast(supabaseAdmin, { campaignId, dailyCap = 500 }) {
  const { data: campaign, error: campErr } = await supabaseAdmin
    .from('email_campaigns')
    .select('*')
    .eq('id', campaignId)
    .maybeSingle();

  if (campErr || !campaign) {
    return { ok: false, error: 'Campaign not found.' };
  }

  const contacts = await fetchAllSubscribedContacts(supabaseAdmin, campaign.target_tag || 'all');
  if (contacts.length === 0) {
    return { ok: false, error: 'No subscribed contacts match this campaign audience.' };
  }

  const safeCap = Math.max(10, Math.min(50000, Number(dailyCap) || 500));
  const nowMs = Date.now();
  const queueRows = contacts.map((contact, idx) => {
    const dayOffset = Math.floor(idx / safeCap);
    const scheduledFor = new Date(nowMs + dayOffset * 24 * 60 * 60 * 1000).toISOString();
    return {
      dedupe_key: `campaign:${campaign.id}:${contact.email}`,
      contact_id: contact.id,
      to_email: contact.email,
      source_type: 'campaign',
      source_id: campaign.id,
      step_index: 0,
      subject: campaign.subject,
      preview_text: campaign.preview_text || '',
      payload: {
        badge: campaign.badge || '0MACHINE OFFER',
        headline: campaign.headline,
        bodyParagraphs: Array.isArray(campaign.body_paragraphs) ? campaign.body_paragraphs : [],
        ctaLabel: campaign.cta_label || 'Open 0Machine →',
        ctaUrl: campaign.cta_url || 'https://app.0machine.com',
        firstName: contact.first_name || '',
      },
      status: 'pending',
      scheduled_for: scheduledFor,
    };
  });

  for (let i = 0; i < queueRows.length; i += INSERT_CHUNK_SIZE) {
    const chunk = queueRows.slice(i, i + INSERT_CHUNK_SIZE);
    const { error: upsertErr } = await supabaseAdmin
      .from('email_send_queue')
      .upsert(chunk, { onConflict: 'dedupe_key', ignoreDuplicates: true });
    if (upsertErr) throw upsertErr;
  }

  await supabaseAdmin
    .from('email_campaigns')
    .update({
      status: 'queued',
      total_recipients: contacts.length,
      updated_at: new Date().toISOString(),
    })
    .eq('id', campaign.id);

  return {
    ok: true,
    totalRecipients: contacts.length,
    dailyCap: safeCap,
    estimatedDays: Math.ceil(contacts.length / safeCap),
  };
}

export async function dispatchEmailQueueBatch(supabaseAdmin, { batchSize = 40 } = {}) {
  const safeBatch = Math.max(1, Math.min(100, Number(batchSize) || 40));
  const nowIso = new Date().toISOString();

  const { data: dueRows, error: dueErr } = await supabaseAdmin
    .from('email_send_queue')
    .select('*')
    .eq('status', 'pending')
    .lte('scheduled_for', nowIso)
    .order('scheduled_for', { ascending: true })
    .limit(safeBatch);

  if (dueErr) {
    throw dueErr;
  }

  const rows = dueRows || [];
  if (rows.length === 0) {
    return { ok: true, processed: 0, sent: 0, failed: 0, skipped: 0, remainingDue: 0 };
  }

  const uniqueEmails = Array.from(new Set(rows.map((r) => r.to_email)));
  const { data: contactRows } = await supabaseAdmin
    .from('email_contacts')
    .select('email, status, first_name')
    .in('email', uniqueEmails);

  const contactMap = new Map((contactRows || []).map((c) => [c.email, c]));
  const brand = await loadEmailBrandSettings(supabaseAdmin);

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  const touchedCampaignIds = new Set();

  const WAVE_SIZE = 5;
  for (let i = 0; i < rows.length; i += WAVE_SIZE) {
    const wave = rows.slice(i, i + WAVE_SIZE);
    await Promise.all(
      wave.map(async (item) => {
        const contact = contactMap.get(item.to_email);
        if (item.source_type !== 'test' && contact && contact.status !== 'subscribed') {
          await supabaseAdmin
            .from('email_send_queue')
            .update({ status: 'skipped_unsubscribed', last_error: `Contact status: ${contact.status}` })
            .eq('id', item.id);
          skipped += 1;
          return;
        }

        const payload = item.payload && typeof item.payload === 'object' ? item.payload : {};
        const rendered = renderBrandedEmail({
          subject: item.subject,
          previewText: item.preview_text || '',
          badge: payload.badge || '0MACHINE WORKSHOP',
          headline: payload.headline || item.subject,
          bodyParagraphs: payload.bodyParagraphs || [],
          ctaLabel: payload.ctaLabel || 'Open 0Machine →',
          ctaUrl: payload.ctaUrl || 'https://app.0machine.com',
          firstName: payload.firstName || contact?.first_name || '',
          toEmail: item.to_email,
          brand,
        });

        const nextAttempts = Number(item.attempts || 0) + 1;
        const result = await sendWithProviderFailover(supabaseAdmin, {
          toEmail: item.to_email,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          unsubscribeUrl: rendered.unsubscribeUrl,
        });

        if (item.source_type === 'campaign') {
          touchedCampaignIds.add(item.source_id);
        }

        if (result.ok) {
          await supabaseAdmin
            .from('email_send_queue')
            .update({
              status: 'sent',
              sent_at: new Date().toISOString(),
              provider_used: result.provider,
              provider_message_id: result.messageId || null,
              attempts: nextAttempts,
              last_error: null,
            })
            .eq('id', item.id);
          sent += 1;
        } else {
          const isFinalFailure = nextAttempts >= 3;
          const retryAt = new Date(Date.now() + 15 * 60 * 1000 * nextAttempts).toISOString();
          await supabaseAdmin
            .from('email_send_queue')
            .update({
              status: isFinalFailure ? 'failed' : 'pending',
              scheduled_for: isFinalFailure ? item.scheduled_for : retryAt,
              attempts: nextAttempts,
              last_error: String(result.error || 'send_failed').slice(0, 300),
            })
            .eq('id', item.id);
          failed += 1;
        }
      })
    );
  }

  for (const campaignId of touchedCampaignIds) {
    const [{ count: sentCount }, { count: failedCount }, { count: pendingCount }] = await Promise.all([
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('source_type', 'campaign').eq('source_id', campaignId).eq('status', 'sent'),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('source_type', 'campaign').eq('source_id', campaignId).eq('status', 'failed'),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('source_type', 'campaign').eq('source_id', campaignId).eq('status', 'pending'),
    ]);

    await supabaseAdmin
      .from('email_campaigns')
      .update({
        sent_count: sentCount || 0,
        failed_count: failedCount || 0,
        status: (pendingCount || 0) === 0 ? 'completed' : 'sending',
        updated_at: new Date().toISOString(),
      })
      .eq('id', campaignId);
  }

  const { count: remainingDue } = await supabaseAdmin
    .from('email_send_queue')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending')
    .lte('scheduled_for', new Date().toISOString());

  return {
    ok: true,
    processed: rows.length,
    sent,
    failed,
    skipped,
    remainingDue: remainingDue || 0,
  };
}
