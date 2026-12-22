import crypto from 'crypto';

const DEFAULT_META_PIXEL_ID = '1429957431108439';
const META_GRAPH_VERSION = 'v21.0';
const META_CAPI_TIMEOUT_MS = 5000;

export function sha256Normalize(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (!normalized) return undefined;
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

export function buildMetaCapiEventPayload({
  eventName,
  eventId,
  email,
  userId,
  value,
  currency = 'USD',
  sourceUrl,
  customData = {},
  eventTime,
  fbp,
  fbc,
  clientIpAddress,
  clientUserAgent,
}) {
  const userData = {};
  const hashedEmail = sha256Normalize(email);
  const hashedUserId = sha256Normalize(userId);
  if (hashedEmail) userData.em = [hashedEmail];
  if (hashedUserId) userData.external_id = [hashedUserId];
  if (fbp) userData.fbp = String(fbp);
  if (fbc) userData.fbc = String(fbc);
  if (clientIpAddress) userData.client_ip_address = String(clientIpAddress);
  if (clientUserAgent) userData.client_user_agent = String(clientUserAgent);

  const normalizedCustomData = { ...customData };
  if (typeof value === 'number' && Number.isFinite(value)) {
    normalizedCustomData.value = Number(value.toFixed(2));
  }
  if (currency) {
    normalizedCustomData.currency = String(currency).toUpperCase();
  }

  const eventPayload = {
    event_name: String(eventName || 'Purchase'),
    event_time: Number.isInteger(eventTime) ? eventTime : Math.floor(Date.now() / 1000),
    action_source: 'website',
    user_data: userData,
    custom_data: normalizedCustomData,
  };

  if (eventId) eventPayload.event_id = String(eventId);
  if (sourceUrl) eventPayload.event_source_url = String(sourceUrl);

  return { data: [eventPayload] };
}

export async function sendMetaCapiEvent(params) {
  const accessToken = (process.env.META_CAPI_ACCESS_TOKEN || '').trim();
  const pixelId = (
    process.env.META_PIXEL_ID ||
    process.env.NEXT_PUBLIC_META_PIXEL_ID ||
    DEFAULT_META_PIXEL_ID
  ).trim();

  if (!accessToken) {
    return { skipped: true, reason: 'missing_token' };
  }

  if (!pixelId) {
    return { skipped: true, reason: 'missing_pixel_id' };
  }

  const payload = buildMetaCapiEventPayload(params);
  if (process.env.META_CAPI_TEST_EVENT_CODE) {
    payload.test_event_code = process.env.META_CAPI_TEST_EVENT_CODE.trim();
  }

  const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(
    pixelId
  )}/events?access_token=${encodeURIComponent(accessToken)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), META_CAPI_TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => '');
      console.warn(`[META CAPI] HTTP ${res.status}: ${errorText.slice(0, 200)}`);
      return { ok: false, status: res.status };
    }

    const result = await res.json().catch(() => ({}));
    return { ok: true, eventsReceived: result?.events_received ?? 1 };
  } catch (err) {
    console.warn('[META CAPI] Delivery skipped due to error:', err?.message || 'unknown');
    return { ok: false, error: 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendMetaCapiPurchase({
  eventId,
  email,
  userId,
  value,
  currency = 'USD',
  contentName,
  sourceUrl,
  orderId,
}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return { skipped: true, reason: 'non_positive_value' };
  }

  const customData = {};
  if (contentName) customData.content_name = String(contentName);
  if (orderId) customData.order_id = String(orderId);

  return sendMetaCapiEvent({
    eventName: 'Purchase',
    eventId,
    email,
    userId,
    value,
    currency,
    sourceUrl: sourceUrl || process.env.NEXT_PUBLIC_APP_URL || 'https://app.0machine.com/success',
    customData,
  });
}
