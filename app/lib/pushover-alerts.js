export const PUSHOVER_ENDPOINT = 'https://api.pushover.net/1/messages.json';
export const SHOPIFY_CHACHING_SOUND = 'cashregister';
const ADMIN_CONSOLE_URL = 'https://www.0machine.com/admin';
const REQUEST_TIMEOUT_MS = 5000;

export function isPushoverConfigured() {
  const token = process.env.PUSHOVER_APP_TOKEN?.trim();
  const user = process.env.PUSHOVER_USER_KEY?.trim();
  return Boolean(token && user);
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

export function formatSaleChaChingPayload({
  amountUsd,
  currency = 'USD',
  productLabel = '0Machine Sale',
  customerEmail = '',
  orderId = '',
} = {}) {
  const amountLabel = formatAmount(amountUsd, currency);
  const safeProduct = String(productLabel || '0Machine Sale').trim() || '0Machine Sale';
  const safeEmail = String(customerEmail || '').trim() || 'New customer';
  const message = `${safeProduct} · ${safeEmail}`;

  return {
    title: `0Machine Sale ${amountLabel}`,
    message: orderId ? `${message}` : message,
    sound: SHOPIFY_CHACHING_SOUND,
    url: ADMIN_CONSOLE_URL,
    url_title: 'Open Admin Console',
    priority: 0,
  };
}

export async function sendPushoverNotification({
  title,
  message,
  sound = SHOPIFY_CHACHING_SOUND,
  url,
  urlTitle,
  priority = 0,
  fetchImpl = fetch,
} = {}) {
  const token = process.env.PUSHOVER_APP_TOKEN?.trim();
  const user = process.env.PUSHOVER_USER_KEY?.trim();

  if (!token || !user) {
    return { sent: false, skipped: true, reason: 'pushover_unconfigured' };
  }

  const body = new URLSearchParams({
    token,
    user,
    title: String(title || '0Machine Notification').slice(0, 250),
    message: String(message || '').slice(0, 1024),
    sound: String(sound || SHOPIFY_CHACHING_SOUND),
    priority: String(Number.isInteger(priority) ? priority : 0),
  });

  if (url) {
    body.set('url', String(url));
  }
  if (urlTitle) {
    body.set('url_title', String(urlTitle).slice(0, 100));
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetchImpl(PUSHOVER_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || (data && data.status === 0)) {
      const apiErr = Array.isArray(data?.errors) && data.errors.length > 0
        ? String(data.errors[0])
        : `Pushover HTTP ${res.status}`;
      return { sent: false, skipped: false, error: apiErr };
    }

    return { sent: true, requestId: data?.request || null };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return {
      sent: false,
      skipped: false,
      error: isAbort ? 'Pushover request timed out' : String(err?.message || 'Pushover request failed'),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function sendSaleChaChingPush(params = {}) {
  const payload = formatSaleChaChingPayload(params);
  return sendPushoverNotification({
    title: payload.title,
    message: payload.message,
    sound: payload.sound,
    url: payload.url,
    urlTitle: payload.url_title,
    priority: payload.priority,
    fetchImpl: params.fetchImpl,
  });
}
