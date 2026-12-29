import crypto from 'crypto';

export const TRANSPARENT_GIF_BUFFER = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
);

const SENSITIVE_URL_PATTERNS = [
  /\/auth\/v1\/verify/i,
  /[?&]type=(?:magiclink|recovery|invite|signup)/i,
  /[#?&]access_token=/i,
  /\/api\/email\/unsubscribe/i,
];

function getTrackingSecret() {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.CRON_SECRET ||
    '0machine-track-dev-fallback-key'
  );
}

function sanitizeHttpUrl(rawUrl) {
  const candidate = String(rawUrl ?? '').trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid url
  }
  return '';
}

export function isSensitiveAuthUrl(rawUrl) {
  const url = String(rawUrl ?? '');
  if (!url) return false;
  return SENSITIVE_URL_PATTERNS.some((re) => re.test(url));
}

export function createTrackingToken(queueId, targetUrl = '') {
  const id = String(queueId ?? '').trim();
  const url = String(targetUrl ?? '');
  return crypto
    .createHmac('sha256', getTrackingSecret())
    .update(`0machine-track:${id}:${url}`)
    .digest('hex')
    .slice(0, 24);
}

export function verifyTrackingToken(queueId, token, targetUrl = '') {
  const id = String(queueId ?? '').trim();
  const provided = String(token ?? '').trim().toLowerCase();
  if (!id || !provided || provided.length !== 24 || !/^[0-9a-f]{24}$/.test(provided)) {
    return false;
  }
  const expected = createTrackingToken(id, targetUrl);
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

export function buildOpenPixelUrl(queueId, baseUrl = 'https://www.0machine.com') {
  const id = String(queueId ?? '').trim();
  if (!id) return '';
  const cleanBase = String(baseUrl || 'https://www.0machine.com').replace(/\/+$/, '');
  const token = createTrackingToken(id, '');
  return `${cleanBase}/api/email/track/open?q=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`;
}

export function buildClickTrackUrl(queueId, targetUrl, baseUrl = 'https://www.0machine.com') {
  const safe = sanitizeHttpUrl(targetUrl);
  const id = String(queueId ?? '').trim();
  if (!safe) return String(targetUrl ?? '');
  if (!id || isSensitiveAuthUrl(safe)) return safe;
  const cleanBase = String(baseUrl || 'https://www.0machine.com').replace(/\/+$/, '');
  const token = createTrackingToken(id, safe);
  return `${cleanBase}/api/email/track/click?q=${encodeURIComponent(id)}&u=${encodeURIComponent(safe)}&t=${encodeURIComponent(token)}`;
}

function makeEmptyBucket() {
  return {
    sent: 0,
    opened: 0,
    clicked: 0,
    openRate: 0,
    clickRate: 0,
    attributedRevenueUsd: 0,
    attributedOrders: 0,
  };
}

function finalizeBucket(bucket) {
  const sent = bucket.sent || 0;
  return {
    sent,
    opened: bucket.opened || 0,
    clicked: bucket.clicked || 0,
    openRate: sent > 0 ? Number(((bucket.opened / sent) * 100).toFixed(1)) : 0,
    clickRate: sent > 0 ? Number(((bucket.clicked / sent) * 100).toFixed(1)) : 0,
    attributedRevenueUsd: Number((bucket.attributedRevenueUsd || 0).toFixed(2)),
    attributedOrders: bucket.attributedOrders || 0,
  };
}

export function computeEmailAnalytics(queueRows = []) {
  const overall = makeEmptyBucket();
  const byFlowRaw = {};
  const byCampaignRaw = {};
  const engagedEmails30d = new Set();
  const emailedEmails = new Set();
  const cutoff30dMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

  for (const row of Array.isArray(queueRows) ? queueRows : []) {
    if (!row || row.status !== 'sent') continue;
    const email = String(row.to_email || '').trim().toLowerCase();
    if (email) emailedEmails.add(email);

    const payload = row.payload && typeof row.payload === 'object' ? row.payload : {};
    const tracking = payload.tracking && typeof payload.tracking === 'object' ? payload.tracking : {};
    const isOpened = Boolean(tracking.openedAt || Number(tracking.openCount || 0) > 0);
    const isClicked = Boolean(tracking.clickedAt || Number(tracking.clickCount || 0) > 0);
    const rev = Number(tracking.attributedRevenueUsd || 0);
    const orders = Number(tracking.attributedOrderCount || 0);

    const lastEngagedIso = tracking.lastClickedAt || tracking.clickedAt || tracking.lastOpenedAt || tracking.openedAt;
    if (email && lastEngagedIso) {
      const ts = new Date(lastEngagedIso).getTime();
      if (Number.isFinite(ts) && ts >= cutoff30dMs) {
        engagedEmails30d.add(email);
      }
    }

    const addTo = (bucket) => {
      bucket.sent += 1;
      if (isOpened) bucket.opened += 1;
      if (isClicked) bucket.clicked += 1;
      if (Number.isFinite(rev) && rev > 0) bucket.attributedRevenueUsd += rev;
      if (Number.isFinite(orders) && orders > 0) bucket.attributedOrders += orders;
    };

    addTo(overall);

    if (row.source_type === 'flow' && row.source_id) {
      if (!byFlowRaw[row.source_id]) byFlowRaw[row.source_id] = makeEmptyBucket();
      addTo(byFlowRaw[row.source_id]);
    } else if (row.source_type === 'abandoned_checkout') {
      if (!byFlowRaw.abandoned_checkout) byFlowRaw.abandoned_checkout = makeEmptyBucket();
      addTo(byFlowRaw.abandoned_checkout);
    } else if (row.source_type === 'campaign' && row.source_id) {
      if (!byCampaignRaw[row.source_id]) byCampaignRaw[row.source_id] = makeEmptyBucket();
      addTo(byCampaignRaw[row.source_id]);
    }
  }

  const byFlow = {};
  for (const [k, v] of Object.entries(byFlowRaw)) {
    byFlow[k] = finalizeBucket(v);
  }
  const byCampaign = {};
  for (const [k, v] of Object.entries(byCampaignRaw)) {
    byCampaign[k] = finalizeBucket(v);
  }

  return {
    overall: finalizeBucket(overall),
    byFlow,
    byCampaign,
    engagedEmails30d,
    emailedEmails,
  };
}
