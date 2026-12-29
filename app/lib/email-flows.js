import { normalizeBrandProfile, normalizeEmail, renderBrandedEmail } from './email-templates.js';
import { sendWithProviderFailover } from './email-providers.js';
import { computeEmailAnalytics } from './email-tracking.js';
import { contactMatchesSegment, parseAudienceTarget } from './email-segments.js';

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

const INSERT_CHUNK_SIZE = 250;

export function resolveDailyCap({ totalContacts, splitDays = 0, dailyCap = 200 } = {}) {
  const numericDays = Number(splitDays);
  if (Number.isFinite(numericDays) && numericDays >= 1) {
    const clampedDays = Math.min(365, Math.max(1, Math.round(numericDays)));
    const safeTotal = Math.max(1, Number(totalContacts) || 0);
    return Math.max(1, Math.min(50000, Math.ceil(safeTotal / clampedDays)));
  }
  return Math.max(1, Math.min(50000, Math.round(Number(dailyCap) || 200)));
}

export const LEAD_MAGNET_100_FLOW = {
  id: 'lead_magnet_100_designs',
  name: '100 Free Designs -> Pro Conversion (4 Emails)',
  description: 'Automatic 8-day sequence delivering the 100 free laser designs immediately and converting new leads to a 0Machine Starter or Pro plan.',
  trigger_type: 'manual_enroll',
  steps: [
    {
      delayHours: 0,
      badge: '100 FREE DESIGNS',
      subject: 'Your 100 free laser-cut SVG & DXF designs are ready',
      previewText: 'Open the 0Machine Design Vault and free CAD generators for LightBurn, xTool, and Glowforge.',
      headline: 'Your 100 free laser designs are ready',
      bodyParagraphs: [
        'Hi {{first_name}},',
        'Thanks for grabbing the 0Machine starter pack. Your free laser-cut SVG and DXF designs are waiting inside the 0Machine Design Vault.',
        'Create your free browser account to open, download, and start cutting on LightBurn, xTool Creative Space, or Glowforge.',
        'While you are inside, try the free CAD generators for finger-joint boxes, living hinges, halftones, and photo-to-SVG right from the same workspace.',
      ],
      ctaLabel: 'Open My 100 Free Designs →',
      ctaUrl: 'https://app.0machine.com',
    },
    {
      delayHours: 48,
      badge: 'CUSTOM FILES IN SECONDS',
      subject: 'Need a custom size that is not in the 100-pack?',
      previewText: 'Generate exact finger-joint boxes, living hinges, halftones, and AI cut vectors in your browser.',
      headline: 'Turn any custom order into a cut-ready file',
      bodyParagraphs: [
        'Hi {{first_name}},',
        'Starter packs cover common projects fast. Custom client orders are different: a 145mm by 92mm box in 3.2mm birch, a living hinge sized for one bottle, or clean line art from a short prompt.',
        'With 0Machine CAD Tools and LaserAI Studio, you generate those exact SVG and DXF files in under a minute with kerf compensation built in.',
        'Test any free generator in your browser now and drop the output straight into LightBurn or xTool.',
      ],
      ctaLabel: 'Try Free CAD & LaserAI Tools →',
      ctaUrl: 'https://www.0machine.com/tools',
    },
    {
      delayHours: 120,
      badge: 'STOP WASTING PLYWOOD',
      subject: 'Fit more parts on every sheet before you cut',
      previewText: 'Auto-nest SVG and DXF parts for your exact laser bed and calculate real job profit in seconds.',
      headline: 'Save plywood and price every job with confidence',
      bodyParagraphs: [
        'Hi {{first_name}},',
        'Good Baltic birch and acrylic cost too much to leave big empty gaps across every sheet.',
        '0Machine Nesting rotates and packs your SVG or DXF parts automatically for your exact laser bed and kerf so you fit more pieces on every cut sheet.',
        'Pair that with the built-in Cost Calculator to factor in material, machine time, and margin before quoting your next customer.',
      ],
      ctaLabel: 'Test Auto-Nesting Free →',
      ctaUrl: 'https://app.0machine.com',
    },
    {
      delayHours: 192,
      badge: 'UPGRADE TO 0MACHINE PRO',
      subject: 'Ready to unlock unlimited nesting and LaserAI?',
      previewText: 'Upgrade to a 0Machine plan for unlimited Auto-Nesting, full Design Vault access, and LaserAI credits.',
      headline: 'Run your whole laser workshop in one place',
      bodyParagraphs: [
        'Hi {{first_name}},',
        'If you have been testing the 100 free designs and CAD tools, upgrading to a 0Machine plan unlocks the full workshop operating system.',
        'You get unlimited Auto-Nesting exports, monthly LaserAI Studio vector credits, complete commercial Design Vault access, and quoting tools built for laser makers.',
        'Compare plans and pick the one that fits your shop today. You can cancel anytime from your billing portal.',
      ],
      ctaLabel: 'Compare 0Machine Plans →',
      ctaUrl: 'https://www.0machine.com/#pricing',
    },
  ],
};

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
  {
    id: LEAD_MAGNET_100_FLOW.id,
    name: LEAD_MAGNET_100_FLOW.name,
    description: LEAD_MAGNET_100_FLOW.description,
    trigger_type: LEAD_MAGNET_100_FLOW.trigger_type,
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

export async function provisionLeadMagnetMagicLink(
  supabaseAdmin,
  { email, firstName = '', redirectTo = 'https://app.0machine.com/auth/callback' } = {}
) {
  const normalized = normalizeEmail(email);
  if (!normalized || !supabaseAdmin?.auth?.admin) {
    return { accountCreated: false, magicLinkUrl: null };
  }

  let accountCreated = false;
  try {
    const safeFirst = String(firstName || '').trim().slice(0, 60);
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: normalized,
      email_confirm: true,
      user_metadata: {
        ...(safeFirst ? { first_name: safeFirst, full_name: safeFirst } : {}),
        source: 'lead_magnet_100_designs',
      },
    });
    if (!createErr && created?.user?.id) {
      accountCreated = true;
    } else if (createErr && !/already|exists|registered/i.test(String(createErr.message || ''))) {
      console.warn('[LEAD MAGNET AUTH] createUser warning:', createErr.message);
    }

    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: normalized,
      options: { redirectTo },
    });
    if (linkErr) {
      console.warn('[LEAD MAGNET AUTH] generateLink warning:', linkErr.message);
      return { accountCreated, magicLinkUrl: null };
    }

    const magicLinkUrl = linkData?.properties?.action_link || null;
    return { accountCreated, magicLinkUrl };
  } catch (err) {
    console.warn('[LEAD MAGNET AUTH] unexpected error:', err?.message || err);
    return { accountCreated, magicLinkUrl: null };
  }
}

export async function enrollLeadMagnetContact(supabaseAdmin, {
  email,
  firstName = '',
  source = 'lead_magnet_popup',
  tag = 'free_100_designs',
  flowId = LEAD_MAGNET_100_FLOW.id,
} = {}) {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    return { ok: false, error: 'Valid email address is required.' };
  }

  const safeFirstName = String(firstName || '').trim().slice(0, 60) || null;
  const contact = await upsertContactTags(supabaseAdmin, {
    email: normalized,
    firstName: safeFirstName,
    fullName: safeFirstName,
    source,
    addTags: [tag],
  });

  if (contact && contact.status !== 'subscribed') {
    return { ok: true, skipped: contact.status, deliveredNow: false, queuedFollowups: 0, accountCreated: false, magicLinkSent: false };
  }

  const { data: flow } = await supabaseAdmin
    .from('email_flows')
    .select('*')
    .eq('id', flowId)
    .maybeSingle();

  if (flow && flow.enabled === false) {
    return { ok: true, skipped: 'flow_disabled', deliveredNow: false, queuedFollowups: 0, accountCreated: false, magicLinkSent: false };
  }

  const steps = Array.isArray(flow?.steps) && flow.steps.length > 0
    ? flow.steps
    : LEAD_MAGNET_100_FLOW.steps;

  const step0Key = `flow:${flowId}:${normalized}:step:0`;
  const { data: existingStep0 } = await supabaseAdmin
    .from('email_send_queue')
    .select('id')
    .eq('dedupe_key', step0Key)
    .maybeSingle();

  if (existingStep0) {
    return { ok: true, alreadyEnrolled: true, deliveredNow: false, queuedFollowups: 0, accountCreated: false, magicLinkSent: false };
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const step0 = steps[0];
  let deliveredNow = false;
  let accountCreated = false;
  let magicLinkUrl = null;
  let sendRes = null;

  if (step0) {
    const baseParagraphs = Array.isArray(step0.bodyParagraphs) ? step0.bodyParagraphs : [];
    const sanitizedStep0Payload = {
      badge: step0.badge || '100 FREE DESIGNS',
      headline: step0.headline || 'Your 100 free laser designs are ready',
      bodyParagraphs: baseParagraphs,
      ctaLabel: step0.ctaLabel || 'Open My 100 Free Designs →',
      ctaUrl: 'https://app.0machine.com',
      firstName: safeFirstName || '',
      exitOnPaid: true,
      smartSendHours: 0,
    };

    // Pre-insert sanitized Step 0 row so we have a queueId for the open pixel
    // (never persist one-time magicLinkUrl in DB queue)
    const { data: step0Inserted } = await supabaseAdmin
      .from('email_send_queue')
      .upsert(
        {
          dedupe_key: step0Key,
          contact_id: contact?.id || null,
          to_email: normalized,
          source_type: 'flow',
          source_id: flowId,
          step_index: 0,
          subject: String(step0.subject || 'Your 100 free laser-cut SVG & DXF designs are ready'),
          preview_text: String(step0.previewText || ''),
          payload: sanitizedStep0Payload,
          status: 'pending',
          attempts: 0,
          scheduled_for: nowIso,
        },
        { onConflict: 'dedupe_key', ignoreDuplicates: true }
      )
      .select('id')
      .maybeSingle();

    const step0QueueId = step0Inserted?.id || '';

    const provisioned = await provisionLeadMagnetMagicLink(supabaseAdmin, {
      email: normalized,
      firstName: safeFirstName || '',
      redirectTo: 'https://app.0machine.com/auth/callback',
    });
    accountCreated = provisioned.accountCreated;
    magicLinkUrl = provisioned.magicLinkUrl;

    const emailParagraphs = magicLinkUrl
      ? [
          ...baseParagraphs,
          accountCreated
            ? 'We created your free 0Machine account automatically — no password needed. Tap the button below for 1-click login.'
            : 'Tap the button below for 1-click login straight into your 0Machine workspace.',
        ]
      : baseParagraphs;

    const brand = await loadEmailBrandSettings(supabaseAdmin);
    const rendered = renderBrandedEmail({
      subject: step0.subject || 'Your 100 free laser-cut SVG & DXF designs are ready',
      previewText: step0.previewText || '',
      badge: step0.badge || '100 FREE DESIGNS',
      headline: step0.headline || 'Your 100 free laser designs are ready',
      bodyParagraphs: emailParagraphs,
      ctaLabel: magicLinkUrl
        ? 'Open My 100 Free Designs (1-Click Login) →'
        : (step0.ctaLabel || 'Open My 100 Free Designs →'),
      ctaUrl: magicLinkUrl || step0.ctaUrl || 'https://app.0machine.com',
      firstName: safeFirstName || '',
      toEmail: normalized,
      brand,
      tracking: step0QueueId ? { queueId: step0QueueId } : null,
    });

    try {
      sendRes = await sendWithProviderFailover(supabaseAdmin, {
        toEmail: normalized,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        unsubscribeUrl: rendered.unsubscribeUrl,
      });
      deliveredNow = Boolean(sendRes?.ok);
    } catch (err) {
      sendRes = { ok: false, error: err?.message || 'immediate_send_failed' };
    }

    if (step0QueueId) {
      await supabaseAdmin
        .from('email_send_queue')
        .update({
          status: deliveredNow ? 'sent' : 'pending',
          sent_at: deliveredNow ? nowIso : null,
          provider_used: deliveredNow ? sendRes.provider || null : null,
          provider_message_id: deliveredNow ? sendRes.messageId || null : null,
          attempts: 1,
          last_error: deliveredNow ? null : String(sendRes?.error || 'send_pending').slice(0, 300),
        })
        .eq('id', step0QueueId);
    }
  }

  const followupRows = steps.slice(1).map((step, offset) => {
    const stepIndex = offset + 1;
    const delayHours = Math.max(1, Number(step.delayHours || stepIndex * 48));
    return {
      dedupe_key: `flow:${flowId}:${normalized}:step:${stepIndex}`,
      contact_id: contact?.id || null,
      to_email: normalized,
      source_type: 'flow',
      source_id: flowId,
      step_index: stepIndex,
      subject: String(step.subject || '0Machine Workshop Update'),
      preview_text: String(step.previewText || ''),
      payload: {
        badge: step.badge || '0MACHINE WORKSHOP',
        headline: step.headline || step.subject || '0Machine',
        bodyParagraphs: Array.isArray(step.bodyParagraphs) ? step.bodyParagraphs : [],
        ctaLabel: step.ctaLabel || 'Open 0Machine →',
        ctaUrl: step.ctaUrl || 'https://www.0machine.com/#pricing',
        firstName: safeFirstName || '',
        exitOnPaid: true,
        smartSendHours: 24,
      },
      status: 'pending',
      scheduled_for: new Date(nowMs + delayHours * 60 * 60 * 1000).toISOString(),
    };
  });

  if (followupRows.length > 0) {
    await supabaseAdmin
      .from('email_send_queue')
      .upsert(followupRows, { onConflict: 'dedupe_key', ignoreDuplicates: true });
  }

  return {
    ok: true,
    alreadyEnrolled: false,
    accountCreated,
    magicLinkSent: Boolean(deliveredNow && magicLinkUrl),
    deliveredNow,
    queuedFollowups: followupRows.length,
  };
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

export async function attributeEmailRevenue(
  supabaseAdmin,
  { email = '', amountUsd = 0, orderId = '', windowDays = 5 } = {}
) {
  const normalized = normalizeEmail(email);
  const amount = Number(amountUsd || 0);
  if (!normalized || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, skipped: 'invalid_input' };
  }

  const safeWindowDays = Math.max(1, Math.min(30, Number(windowDays) || 5));
  const cutoffIso = new Date(Date.now() - safeWindowDays * 24 * 60 * 60 * 1000).toISOString();

  const { data: recentRows, error } = await supabaseAdmin
    .from('email_send_queue')
    .select('id, source_type, source_id, sent_at, payload')
    .eq('to_email', normalized)
    .eq('status', 'sent')
    .gte('sent_at', cutoffIso)
    .order('sent_at', { ascending: false })
    .limit(15);

  if (error) {
    return { ok: false, error: error.message };
  }
  const rows = Array.isArray(recentRows) ? recentRows : [];
  if (rows.length === 0) {
    return { ok: true, attributed: false, reason: 'no_recent_email' };
  }

  const cleanOrderId = String(orderId || '').trim();
  if (cleanOrderId) {
    for (const r of rows) {
      const existingIds = Array.isArray(r?.payload?.tracking?.attributedOrderIds)
        ? r.payload.tracking.attributedOrderIds
        : [];
      if (existingIds.includes(cleanOrderId)) {
        return { ok: true, attributed: false, duplicate: true };
      }
    }
  }

  // Klaviyo priority: most recent clicked -> most recent opened -> most recent sent
  const clicked = rows.find((r) => Boolean(r?.payload?.tracking?.clickedAt || Number(r?.payload?.tracking?.clickCount || 0) > 0));
  const opened = rows.find((r) => Boolean(r?.payload?.tracking?.openedAt || Number(r?.payload?.tracking?.openCount || 0) > 0));
  const winner = clicked || opened || rows[0];

  const payload = winner.payload && typeof winner.payload === 'object' ? winner.payload : {};
  const prev = payload.tracking && typeof payload.tracking === 'object' ? payload.tracking : {};
  const prevOrders = Array.isArray(prev.attributedOrderIds) ? prev.attributedOrderIds : [];
  const nextOrders = cleanOrderId ? [...prevOrders, cleanOrderId].slice(-50) : prevOrders;

  const nextPayload = {
    ...payload,
    tracking: {
      ...prev,
      attributedRevenueUsd: Number((Number(prev.attributedRevenueUsd || 0) + amount).toFixed(2)),
      attributedOrderCount: Number(prev.attributedOrderCount || 0) + 1,
      attributedOrderIds: nextOrders,
      lastAttributedAt: new Date().toISOString(),
    },
  };

  const { error: upErr } = await supabaseAdmin
    .from('email_send_queue')
    .update({ payload: nextPayload })
    .eq('id', winner.id);

  if (upErr) {
    return { ok: false, error: upErr.message };
  }

  return {
    ok: true,
    attributed: true,
    queueId: winner.id,
    sourceType: winner.source_type,
    sourceId: winner.source_id,
    basis: clicked ? 'click' : opened ? 'open' : 'send',
    amountUsd: Number(amount.toFixed(2)),
  };
}

export async function markCheckoutRecovered(
  supabaseAdmin,
  { sessionId = '', email = '', amountUsd = 0, orderId = '' }
) {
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

    // Smart Exit: cancel pending flow emails marked exitOnPaid !== false
    const { data: pendingFlowRows } = await supabaseAdmin
      .from('email_send_queue')
      .select('id, payload')
      .eq('source_type', 'flow')
      .eq('to_email', normalized)
      .eq('status', 'pending');

    const exitIds = (pendingFlowRows || [])
      .filter((r) => r?.payload?.exitOnPaid !== false)
      .map((r) => r.id);

    if (exitIds.length > 0) {
      await supabaseAdmin
        .from('email_send_queue')
        .update({
          status: 'cancelled',
          last_error: 'Smart Exit: customer upgraded to paid',
        })
        .in('id', exitIds);
    }

    await upsertContactTags(supabaseAdmin, {
      email: normalized,
      source: 'stripe_purchase',
      addTags: ['paid_customer'],
    });

    const numericAmount = Number(amountUsd || 0);
    if (numericAmount > 0) {
      await attributeEmailRevenue(supabaseAdmin, {
        email: normalized,
        amountUsd: numericAmount,
        orderId: orderId || sessionId || '',
      }).catch((err) => {
        console.warn('[EMAIL REVENUE ATTRIBUTION WARNING]:', err?.message || err);
      });
    }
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

async function fetchAllSubscribedContacts(supabaseAdmin, target = 'all', context = {}) {
  const parsed = parseAudienceTarget(target);
  const all = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    let query = supabaseAdmin
      .from('email_contacts')
      .select('id, email, first_name, full_name, tags, status')
      .eq('status', 'subscribed')
      .order('created_at', { ascending: true })
      .range(from, from + pageSize - 1);

    if (parsed.kind === 'tag') {
      query = query.contains('tags', [parsed.value]);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  if (parsed.kind !== 'segment') {
    return all;
  }

  let engagedEmails30d = context.engagedEmails30d;
  let emailedEmails = context.emailedEmails;
  if (
    (parsed.value === 'engaged_30d' && !engagedEmails30d) ||
    (parsed.value === 'never_emailed' && !emailedEmails)
  ) {
    const { data: sentRows } = await supabaseAdmin
      .from('email_send_queue')
      .select('to_email, status, payload')
      .eq('status', 'sent')
      .order('sent_at', { ascending: false })
      .limit(5000);
    const analytics = computeEmailAnalytics(sentRows || []);
    engagedEmails30d = analytics.engagedEmails30d;
    emailedEmails = analytics.emailedEmails;
  }

  return all.filter((contact) =>
    contactMatchesSegment(contact, parsed.value, { engagedEmails30d, emailedEmails })
  );
}

export async function enrollContactsInFlow(
  supabaseAdmin,
  { flowId, tag = 'all', dailyCap = 200, splitDays = 0, smartSendHours = 24, exitOnPaid = true }
) {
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
    return { ok: false, error: 'No subscribed contacts match the selected audience.' };
  }

  const safeCap = resolveDailyCap({ totalContacts: contacts.length, splitDays, dailyCap });
  const safeSmartSendHours = Math.max(0, Math.min(168, Math.round(Number(smartSendHours) || 0)));
  const safeExitOnPaid = Boolean(exitOnPaid);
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
          exitOnPaid: safeExitOnPaid,
          smartSendHours: safeSmartSendHours,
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
    smartSendHours: safeSmartSendHours,
    exitOnPaid: safeExitOnPaid,
  };
}

export async function queueCampaignBlast(
  supabaseAdmin,
  { campaignId, dailyCap = 200, splitDays = 0, smartSendHours = 24 }
) {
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

  const safeCap = resolveDailyCap({ totalContacts: contacts.length, splitDays, dailyCap });
  const safeSmartSendHours = Math.max(0, Math.min(168, Math.round(Number(smartSendHours) || 0)));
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
        smartSendHours: safeSmartSendHours,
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

export async function dispatchEmailQueueBatch(supabaseAdmin, { batchSize = 25, waveDelayMs = 250 } = {}) {
  const safeBatch = Math.max(1, Math.min(100, Number(batchSize) || 25));
  const safeDelay = Math.max(0, Math.min(2000, Number(waveDelayMs) || 0));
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
    .select('email, status, first_name, tags')
    .in('email', uniqueEmails);

  const contactMap = new Map((contactRows || []).map((c) => [c.email, c]));

  // One batched Smart Sending lookup for all recipients in this batch
  let maxSmartSendHours = 0;
  for (const r of rows) {
    const hrs = Number(r?.payload?.smartSendHours || 0);
    if (Number.isFinite(hrs) && hrs > maxSmartSendHours) {
      maxSmartSendHours = hrs;
    }
  }
  const recentSentByEmail = new Map();
  if (maxSmartSendHours > 0 && uniqueEmails.length > 0) {
    const cutoffIso = new Date(Date.now() - maxSmartSendHours * 60 * 60 * 1000).toISOString();
    const { data: recentSentRows } = await supabaseAdmin
      .from('email_send_queue')
      .select('to_email, sent_at')
      .in('to_email', uniqueEmails)
      .eq('status', 'sent')
      .gte('sent_at', cutoffIso);
    for (const rs of recentSentRows || []) {
      const ts = new Date(rs.sent_at || 0).getTime();
      if (!Number.isFinite(ts) || !rs.to_email) continue;
      const prevTs = recentSentByEmail.get(rs.to_email) || 0;
      if (ts > prevTs) recentSentByEmail.set(rs.to_email, ts);
    }
  }

  const brand = await loadEmailBrandSettings(supabaseAdmin);
  const sentThisBatch = new Set();

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  const touchedCampaignIds = new Set();

  const WAVE_SIZE = 5;
  for (let i = 0; i < rows.length; i += WAVE_SIZE) {
    if (i > 0 && safeDelay > 0) {
      await new Promise((resolve) => setTimeout(resolve, safeDelay));
    }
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

        // Smart Exit: skip pending flow emails if the contact is already a paid_customer
        const contactTags = Array.isArray(contact?.tags) ? contact.tags : [];
        if (
          item.source_type === 'flow' &&
          payload.exitOnPaid !== false &&
          contactTags.includes('paid_customer')
        ) {
          await supabaseAdmin
            .from('email_send_queue')
            .update({
              status: 'cancelled',
              last_error: 'Smart Exit: already paid_customer',
            })
            .eq('id', item.id);
          skipped += 1;
          return;
        }

        // Smart Sending: skip if emailed inside the recipient's smartSendHours window
        const smartSendHours = Math.max(0, Number(payload.smartSendHours || 0));
        const isExemptFromSmartSend =
          item.source_type === 'test' ||
          (item.source_type === 'abandoned_checkout' && Number(item.step_index || 0) === 0);
        if (!isExemptFromSmartSend && smartSendHours > 0) {
          const lastSentTs = recentSentByEmail.get(item.to_email) || 0;
          const windowMs = smartSendHours * 60 * 60 * 1000;
          if (sentThisBatch.has(item.to_email) || (lastSentTs > 0 && lastSentTs >= Date.now() - windowMs)) {
            await supabaseAdmin
              .from('email_send_queue')
              .update({
                status: 'cancelled',
                last_error: `Smart Sending: emailed within ${smartSendHours}h`,
              })
              .eq('id', item.id);
            skipped += 1;
            return;
          }
        }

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
          tracking: item.id ? { queueId: item.id } : null,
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
          sentThisBatch.add(item.to_email);
          recentSentByEmail.set(item.to_email, Date.now());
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
