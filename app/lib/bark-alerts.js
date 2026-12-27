export const DEFAULT_BARK_SERVER_URL = 'https://api.day.app';
export const DEFAULT_BARK_SOUND = '0machine_alert';
export const DEFAULT_BARK_LEVEL = 'critical';
export const DEFAULT_BARK_VOLUME = 8;
export const BARK_ADMIN_ICON_URL = 'https://www.0machine.com/icon-192.png';
export const BARK_ADMIN_CONSOLE_URL = 'https://www.0machine.com/admin';
const REQUEST_TIMEOUT_MS = 5000;

function resolveBarkVolume(value) {
  const raw = value ?? process.env.BARK_VOLUME ?? DEFAULT_BARK_VOLUME;
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_BARK_VOLUME;
  return Math.max(0, Math.min(10, num));
}

export function isBarkConfigured() {
  const raw = process.env.BARK_DEVICE_KEY?.trim();
  return Boolean(raw);
}

export function resolveBarkPushEndpoint() {
  const raw = process.env.BARK_SERVER_URL?.trim() || DEFAULT_BARK_SERVER_URL;
  const clean = raw.replace(/\/+$/, '');
  if (clean.endsWith('/push')) {
    return clean;
  }
  return `${clean}/push`;
}

function formatAmount(amountUsd, currency = 'USD') {
  const numeric = Number(amountUsd);
  const safeAmount = Number.isFinite(numeric) ? numeric.toFixed(2) : '0.00';
  const upperCurrency = String(currency || 'USD').toUpperCase();
  if (upperCurrency === 'USD') {
    return `+$${safeAmount}`;
  }
  return `+${safeAmount} ${upperCurrency}`;
}

export function formatBarkSalePayload({
  amountUsd,
  currency = 'USD',
  productLabel = '0Machine Sale',
  customerEmail = '',
  sound,
  level,
  volume,
} = {}) {
  const amountLabel = formatAmount(amountUsd, currency);
  const safeProduct = String(productLabel || '0Machine Sale').trim() || '0Machine Sale';
  const safeEmail = String(customerEmail || '').trim() || 'New customer';
  const resolvedSound =
    String(sound || process.env.BARK_SOUND?.trim() || DEFAULT_BARK_SOUND).trim() ||
    DEFAULT_BARK_SOUND;
  const resolvedLevel =
    String(level || process.env.BARK_LEVEL?.trim() || DEFAULT_BARK_LEVEL).trim() ||
    DEFAULT_BARK_LEVEL;
  const resolvedVolume = resolveBarkVolume(volume);

  return {
    title: `0Machine Sale ${amountLabel}`,
    body: `${safeProduct} · ${safeEmail}`,
    sound: resolvedSound,
    icon: BARK_ADMIN_ICON_URL,
    group: '0Machine Sales',
    url: BARK_ADMIN_CONSOLE_URL,
    level: resolvedLevel,
    volume: resolvedVolume,
  };
}

export async function sendBarkNotification({
  title,
  body,
  sound = DEFAULT_BARK_SOUND,
  icon = BARK_ADMIN_ICON_URL,
  group = '0Machine Sales',
  url = BARK_ADMIN_CONSOLE_URL,
  level = DEFAULT_BARK_LEVEL,
  volume = DEFAULT_BARK_VOLUME,
  fetchImpl = fetch,
} = {}) {
  const rawKey = process.env.BARK_DEVICE_KEY?.trim();
  if (!rawKey) {
    return { sent: false, skipped: true, reason: 'bark_unconfigured' };
  }

  const keys = rawKey
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);

  if (keys.length === 0) {
    return { sent: false, skipped: true, reason: 'bark_unconfigured' };
  }

  const payload = {
    title: String(title || '0Machine Notification').slice(0, 250),
    body: String(body || '').slice(0, 1024),
    sound: String(sound || DEFAULT_BARK_SOUND),
    icon: String(icon || BARK_ADMIN_ICON_URL),
    group: String(group || '0Machine Sales'),
    url: String(url || BARK_ADMIN_CONSOLE_URL),
    level: String(level || DEFAULT_BARK_LEVEL),
    volume: resolveBarkVolume(volume),
  };

  if (keys.length === 1) {
    payload.device_key = keys[0];
  } else {
    payload.device_keys = keys;
  }

  const endpoint = resolveBarkPushEndpoint();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || (data && typeof data.code === 'number' && data.code !== 200)) {
      const apiErr = data?.message ? String(data.message) : `Bark HTTP ${res.status}`;
      return { sent: false, skipped: false, error: apiErr };
    }

    return { sent: true, timestamp: data?.timestamp || null };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return {
      sent: false,
      skipped: false,
      error: isAbort ? 'Bark request timed out' : String(err?.message || 'Bark request failed'),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function sendSaleChaChingBark(params = {}) {
  const payload = formatBarkSalePayload(params);
  return sendBarkNotification({
    title: payload.title,
    body: payload.body,
    sound: payload.sound,
    icon: payload.icon,
    group: payload.group,
    url: payload.url,
    level: payload.level,
    volume: payload.volume,
    fetchImpl: params.fetchImpl,
  });
}
