import crypto from 'crypto';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { sendSubscriptionReceiptEmail } from './email.js';
import {
  assertSafeStripeConfig,
  assertSafeSupabaseConfig,
  DEFAULT_PRODUCTION_SUPABASE_URL,
} from './staging-guard.js';

export const DEFAULT_SUPABASE_URL = DEFAULT_PRODUCTION_SUPABASE_URL;

export const CANONICAL_SUBSCRIPTION_ITEMS = {
  pro_monthly: {
    key: 'pro_monthly',
    plan: 'pro',
    cycle: 'monthly',
    amountUsd: 19,
    amountCents: 1900,
    durationDays: 30,
    title: '0Machine Workshop Pro — Monthly Pass (30 Days)',
  },
  pro_annual: {
    key: 'pro_annual',
    plan: 'pro',
    cycle: 'annual',
    amountUsd: 149,
    amountCents: 14900,
    durationDays: 365,
    title: '0Machine Workshop Pro — Annual Pass (365 Days)',
  },
  starter_monthly: {
    key: 'starter_monthly',
    plan: 'starter',
    cycle: 'monthly',
    amountUsd: 9,
    amountCents: 900,
    durationDays: 30,
    title: '0Machine Starter — Monthly Pass (30 Days)',
  },
  starter_annual: {
    key: 'starter_annual',
    plan: 'starter',
    cycle: 'annual',
    amountUsd: 59,
    amountCents: 5900,
    durationDays: 365,
    title: '0Machine Starter — Annual Pass (365 Days)',
  },
};

export const CANONICAL_AI_PACKS = {
  pack_100: {
    id: 'pack_100',
    name: '0Machine AI Studio — 100 Credits',
    credits: 100,
    amountUsd: 10,
    amountCents: 1000,
    description: '100 AI CAD Vector generation credits ($0.10/credit). Credits never expire.',
  },
  pack_300: {
    id: 'pack_300',
    name: '0Machine AI Studio — 300 Credits (20% Bonus)',
    credits: 300,
    amountUsd: 25,
    amountCents: 2500,
    description: '300 AI CAD Vector generation credits ($0.083/credit). Save 20%. Credits never expire.',
  },
  pack_700: {
    id: 'pack_700',
    name: '0Machine AI Studio — 700 Credits (40% Bonus)',
    credits: 700,
    amountUsd: 50,
    amountCents: 5000,
    description: '700 AI CAD Vector generation credits ($0.071/credit). Save 40%. Credits never expire.',
  },
};

let _cachedSupabaseUrl = null;
let _cachedServiceRoleKey = null;
let _cachedSupabaseAdmin = null;

export function getSupabaseAdminClient() {
  const { url: supabaseUrl } = assertSafeSupabaseConfig({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error('Server misconfiguration: SUPABASE_SERVICE_ROLE_KEY is missing.');
  }

  if (
    _cachedSupabaseAdmin &&
    _cachedSupabaseUrl === supabaseUrl &&
    _cachedServiceRoleKey === serviceRoleKey
  ) {
    return _cachedSupabaseAdmin;
  }

  _cachedSupabaseUrl = supabaseUrl;
  _cachedServiceRoleKey = serviceRoleKey;
  _cachedSupabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return _cachedSupabaseAdmin;
}

let _cachedVaultMasterSecret = null;
let _cachedVaultKey = null;

function getVaultEncryptionKey() {
  const masterSecret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!masterSecret) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for vault key derivation.');
  }

  if (_cachedVaultKey && _cachedVaultMasterSecret === masterSecret) {
    return Buffer.from(_cachedVaultKey);
  }

  const derived = crypto.scryptSync(masterSecret, '0machine-payment-gateway-vault-v1', 32);
  _cachedVaultMasterSecret = masterSecret;
  _cachedVaultKey = Buffer.from(derived);
  return Buffer.from(_cachedVaultKey);
}

export function encryptGatewaySecrets(secretsObj) {
  const key = getVaultEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify(secretsObj || {});
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptGatewaySecrets(cipherText) {
  if (!cipherText || typeof cipherText !== 'string' || !cipherText.startsWith('v1:')) {
    return {};
  }
  try {
    const [, ivHex, tagHex, encHex] = cipherText.split(':');
    if (!ivHex || !tagHex || !encHex) return {};
    const key = getVaultEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encHex, 'hex')),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf8')) || {};
  } catch (err) {
    console.error('[PAYMENT VAULT] Failed to decrypt gateway secrets:', err.message);
    return {};
  }
}

export function maskSecretValue(val) {
  if (!val || typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 6) return '••••••';
  return `••••••••${trimmed.slice(-4)}`;
}

export function resolveGatewayCredentials(row) {
  const id = row?.id;
  const pub = row?.public_config || {};
  const sec = decryptGatewaySecrets(row?.encrypted_secrets);

  if (id === 'stripe') {
    const secretKey = sec.secret_key || process.env.STRIPE_SECRET_KEY || '';
    const webhookSecret = sec.webhook_secret || process.env.STRIPE_WEBHOOK_SECRET || '';
    const publishableKey =
      pub.publishable_key || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';
    assertSafeStripeConfig({ secretKey, publishableKey });
    return {
      secretKey,
      webhookSecret,
      publishableKey,
      isConfigured: Boolean(secretKey),
      usingEnvFallback: !sec.secret_key && Boolean(process.env.STRIPE_SECRET_KEY),
      secretMasks: {
        secret_key: maskSecretValue(secretKey),
        webhook_secret: maskSecretValue(webhookSecret),
      },
      webhookPath: '/api/webhooks/stripe',
    };
  }

  if (id === 'paypal') {
    const clientId = pub.client_id || process.env.PAYPAL_CLIENT_ID || '';
    const clientSecret = sec.client_secret || process.env.PAYPAL_CLIENT_SECRET || '';
    const webhookId = pub.webhook_id || process.env.PAYPAL_WEBHOOK_ID || '';
    return {
      clientId,
      clientSecret,
      webhookId,
      isConfigured: Boolean(clientId && clientSecret),
      usingEnvFallback: !sec.client_secret && Boolean(process.env.PAYPAL_CLIENT_SECRET),
      secretMasks: {
        client_secret: maskSecretValue(clientSecret),
      },
      webhookPath: '/api/webhooks/paypal',
    };
  }

  if (id === 'nowpayments') {
    const apiKey = sec.api_key || process.env.NOWPAYMENTS_API_KEY || '';
    const ipnSecret = sec.ipn_secret || process.env.NOWPAYMENTS_IPN_SECRET || '';
    return {
      apiKey,
      ipnSecret,
      isConfigured: Boolean(apiKey),
      usingEnvFallback: !sec.api_key && Boolean(process.env.NOWPAYMENTS_API_KEY),
      secretMasks: {
        api_key: maskSecretValue(apiKey),
        ipn_secret: maskSecretValue(ipnSecret),
      },
      webhookPath: '/api/webhooks/nowpayments',
    };
  }

  if (id === 'razorpay') {
    const keyId = pub.key_id || process.env.RAZORPAY_KEY_ID || '';
    const keySecret = sec.key_secret || process.env.RAZORPAY_KEY_SECRET || '';
    const webhookSecret = sec.webhook_secret || process.env.RAZORPAY_WEBHOOK_SECRET || '';
    return {
      keyId,
      keySecret,
      webhookSecret,
      isConfigured: Boolean(keyId && keySecret),
      usingEnvFallback: !sec.key_secret && Boolean(process.env.RAZORPAY_KEY_SECRET),
      secretMasks: {
        key_secret: maskSecretValue(keySecret),
        webhook_secret: maskSecretValue(webhookSecret),
      },
      webhookPath: '/api/webhooks/razorpay',
    };
  }

  return {
    isConfigured: false,
    usingEnvFallback: false,
    secretMasks: {},
    webhookPath: '',
  };
}

export function formatGatewayForAdmin(row) {
  const creds = resolveGatewayCredentials(row);
  return {
    id: row.id,
    display_name: row.display_name,
    subtitle: row.subtitle,
    enabled: Boolean(row.enabled),
    mode: row.mode || 'live',
    sort_order: row.sort_order ?? 0,
    supports_subscriptions: Boolean(row.supports_subscriptions),
    supports_ai_credits: Boolean(row.supports_ai_credits),
    public_config: row.public_config || {},
    updated_at: row.updated_at,
    isConfigured: creds.isConfigured,
    usingEnvFallback: creds.usingEnvFallback,
    secretMasks: creds.secretMasks,
    webhookPath: creds.webhookPath,
  };
}

export async function testGatewayConnection(row) {
  const creds = resolveGatewayCredentials(row);
  if (!creds.isConfigured) {
    throw new Error(`Missing required API credentials for ${row.display_name}.`);
  }

  if (row.id === 'stripe') {
    const stripe = new Stripe(creds.secretKey, { apiVersion: '2023-10-16' });
    const bal = await stripe.balance.retrieve();
    const modeLabel = bal.livemode ? 'LIVE' : 'TEST';
    return {
      ok: true,
      message: `Stripe API verified (${modeLabel} mode · Dynamic Payment Methods active).`,
    };
  }

  if (row.id === 'paypal') {
    const baseUrl =
      row.mode === 'sandbox'
        ? 'https://api-m.sandbox.paypal.com'
        : 'https://api-m.paypal.com';
    const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64');
    const res = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    const data = await res.json();
    if (!res.ok || !data.access_token) {
      throw new Error(data.error_description || data.message || 'PayPal OAuth handshake failed.');
    }
    return {
      ok: true,
      message: `PayPal OAuth2 verified (${row.mode.toUpperCase()} environment).`,
    };
  }

  if (row.id === 'nowpayments') {
    const baseUrl =
      row.mode === 'sandbox'
        ? 'https://api-sandbox.nowpayments.io'
        : 'https://api.nowpayments.io';
    const res = await fetch(`${baseUrl}/v1/currencies`, {
      headers: { 'x-api-key': creds.apiKey },
    });
    const data = await res.json();
    if (!res.ok || !Array.isArray(data.currencies)) {
      throw new Error(data.message || 'NOWPayments API key rejected.');
    }
    return {
      ok: true,
      message: `NOWPayments connected (${data.currencies.length} cryptocurrencies enabled, incl. BTC & USDT).`,
    };
  }

  if (row.id === 'razorpay') {
    const basic = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/payments?count=1', {
      headers: { Authorization: `Basic ${basic}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.description || 'Razorpay API authentication failed.');
    }
    return {
      ok: true,
      message: 'Razorpay API credentials verified.',
    };
  }

  throw new Error(`Unsupported gateway provider: ${row.id}`);
}

/**
 * Compact HMAC-signed order token (< 95 chars) safe for PayPal custom_id, NOWPayments order_id, and Razorpay reference_id.
 * Format: v1|<kind:sub|ai>|<userId>|<itemKey>|<ts36>|<sig10>
 */
export function encodeSignedOrderToken({ kind, userId, itemKey }) {
  const cleanKind = kind === 'ai' ? 'ai' : 'sub';
  const cleanUser = String(userId || 'anon').trim();
  const cleanItem = String(itemKey || '').trim();
  const ts = Math.floor(Date.now() / 1000).toString(36);
  const core = `v1|${cleanKind}|${cleanUser}|${cleanItem}|${ts}`;
  const sig = crypto
    .createHmac('sha256', getVaultEncryptionKey())
    .update(core)
    .digest('hex')
    .slice(0, 12);
  return `${core}|${sig}`;
}

export function decodeSignedOrderToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('|');
  if (parts.length !== 6 || parts[0] !== 'v1') return null;
  const [, kind, userId, itemKey, ts, sig] = parts;
  const core = `v1|${kind}|${userId}|${itemKey}|${ts}`;
  const expectedSig = crypto
    .createHmac('sha256', getVaultEncryptionKey())
    .update(core)
    .digest('hex')
    .slice(0, 12);

  if (sig.length !== expectedSig.length) return null;
  const valid = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
  if (!valid) return null;

  if (kind === 'ai') {
    const pack = CANONICAL_AI_PACKS[itemKey];
    if (!pack) return null;
    return {
      kind: 'ai',
      userId: userId === 'anon' ? '' : userId,
      packageId: pack.id,
      credits: pack.credits,
      expectedUsd: pack.amountUsd,
    };
  }

  const sub = CANONICAL_SUBSCRIPTION_ITEMS[itemKey];
  if (!sub) return null;
  return {
    kind: 'sub',
    userId: userId === 'anon' ? '' : userId,
    plan: sub.plan,
    cycle: sub.cycle,
    durationDays: sub.durationDays,
    expectedUsd: sub.amountUsd,
  };
}

const PAYPAL_SAFETY_BUFFER_SEC = 120;
const PAYPAL_MAX_TTL_SEC = 1800; // Cap in-memory token reuse at 30 minutes
const PAYPAL_MIN_CACHEABLE_SEC = 30;
const PAYPAL_OAUTH_TIMEOUT_MS = 8000;
const MAX_PAYPAL_CACHE_ENTRIES = 16;

const _paypalTokenCache = new Map();
const _paypalInflightRequests = new Map();

export function clearPayPalTokenCache() {
  _paypalTokenCache.clear();
  _paypalInflightRequests.clear();
}

export async function getPayPalAccessToken(creds, mode, options = {}) {
  const normalizedMode = mode === 'sandbox' ? 'sandbox' : 'live';
  const baseUrl =
    normalizedMode === 'sandbox'
      ? 'https://api-m.sandbox.paypal.com'
      : 'https://api-m.paypal.com';

  if (!creds?.clientId || !creds?.clientSecret) {
    throw new Error('Missing PayPal clientId or clientSecret credentials.');
  }

  const bypassCache = Boolean(options?.bypassCache);
  const cacheKey = crypto
    .createHash('sha256')
    .update(`${normalizedMode}|${creds.clientId}|${creds.clientSecret}`)
    .digest('hex');

  const now = Date.now();
  if (!bypassCache) {
    const cached = _paypalTokenCache.get(cacheKey);
    if (cached && cached.expiresAtMs > now) {
      return { accessToken: cached.accessToken, baseUrl: cached.baseUrl, cached: true };
    }
    if (cached) {
      _paypalTokenCache.delete(cacheKey);
    }

    const inflight = _paypalInflightRequests.get(cacheKey);
    if (inflight) {
      return inflight;
    }
  }

  const fetchTokenPromise = (async () => {
    const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), PAYPAL_OAUTH_TIMEOUT_MS);

    try {
      const res = await fetch(`${baseUrl}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok || !data.access_token) {
        throw new Error(data.error_description || 'Failed to authenticate with PayPal API.');
      }

      const rawExpiresInSec = Number(data.expires_in) || 3600;
      const effectiveTtlSec = Math.min(
        PAYPAL_MAX_TTL_SEC,
        rawExpiresInSec - PAYPAL_SAFETY_BUFFER_SEC
      );

      if (!bypassCache && effectiveTtlSec >= PAYPAL_MIN_CACHEABLE_SEC) {
        if (_paypalTokenCache.size >= MAX_PAYPAL_CACHE_ENTRIES) {
          const oldestKey = _paypalTokenCache.keys().next().value;
          if (oldestKey) _paypalTokenCache.delete(oldestKey);
        }
        _paypalTokenCache.set(cacheKey, {
          accessToken: data.access_token,
          baseUrl,
          expiresAtMs: Date.now() + effectiveTtlSec * 1000,
        });
      }

      return { accessToken: data.access_token, baseUrl, cached: false };
    } finally {
      clearTimeout(timeoutId);
      if (!bypassCache) {
        _paypalInflightRequests.delete(cacheKey);
      }
    }
  })();

  if (!bypassCache) {
    _paypalInflightRequests.set(cacheKey, fetchTokenPromise);
  }

  return fetchTokenPromise;
}

export const PRO_STRIPE_PRICE_IDS = new Set([
  'price_1TuaQPGNkz6GTxuMEEjO6kny', // 0Machine Pro Workshop ($19/mo canonical)
  'price_1U0sHtGNkz6GTxuMtY8nj81a', // 0machine Pro Monthly ($19/mo)
  'price_1U0sHkGNkz6GTxuMW2LnYzpW', // 0machine Pro Annual ($149/yr)
  'price_1TuaQVGNkz6GTxuMi59lGKB5', // 0Machine Industrial
]);

export const STARTER_STRIPE_PRICE_IDS = new Set([
  'price_1TAtn4GNkz6GTxuMwTn9DjU3', // 0machine Starter ($9/mo legacy)
  'price_1U0sHpGNkz6GTxuMMsaB6NUp', // 0machine Starter Annual ($59/yr)
]);

const WEBHOOK_STALE_PROCESSING_MS = 2 * 60 * 1000;

/**
 * Resolves Stripe SDK instance and merged Vault/Env credentials consistently across all billing routes.
 */
export async function resolveStripeClientAndCredentials(supabaseAdmin) {
  let gatewayRow = null;
  if (supabaseAdmin) {
    const { data } = await supabaseAdmin
      .from('payment_gateways')
      .select('*')
      .eq('id', 'stripe')
      .maybeSingle();
    gatewayRow = data || null;
  }

  const creds = resolveGatewayCredentials(
    gatewayRow || { id: 'stripe', mode: 'live', public_config: {} }
  );

  if (!creds.secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured in Vault or environment variables.');
  }

  const stripe = new Stripe(creds.secretKey, {
    apiVersion: '2023-10-16',
  });

  return { stripe, creds, gatewayRow };
}

/**
 * Resolves a Supabase auth.users UUID by email in O(1) via `resolve_auth_user_id_by_email` RPC,
 * with an automatic multi-page `auth.admin.listUsers` fallback (up to 50,000 users) if the
 * Phase 2A helper RPC has not yet been applied to the database.
 */
export async function resolveAuthUserIdByEmail(supabaseAdmin, rawEmail) {
  const cleanEmail = String(rawEmail || '')
    .trim()
    .toLowerCase();
  if (!cleanEmail || !supabaseAdmin) return null;

  // 1. Primary O(1) indexed lookup via service_role RPC
  try {
    const { data: rpcUserId, error: rpcErr } = await supabaseAdmin.rpc(
      'resolve_auth_user_id_by_email',
      { p_email: cleanEmail }
    );
    if (!rpcErr) {
      return rpcUserId || null;
    }
  } catch {
    // Fall through to multi-page Auth Admin enumeration if RPC is not yet deployed
  }

  // 2. Resilient multi-page pagination fallback (eliminates 50 and 1,000 user cliffs)
  const perPage = 1000;
  const maxPages = 50;
  for (let page = 1; page <= maxPages; page += 1) {
    const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (listErr) {
      throw new Error(`Auth user lookup failed on page ${page}: ${listErr.message}`);
    }
    const users = listData?.users || [];
    const matched = users.find((u) => u.email?.trim().toLowerCase() === cleanEmail);
    if (matched?.id) {
      return matched.id;
    }
    if (users.length < perPage) {
      break;
    }
  }

  return null;
}

/**
 * Atomic claim-first idempotency guard on `public.payment_webhook_events`.
 * Prevents concurrent duplicate webhook/capture executions from double-fulfilling or double-emailing.
 */
export async function claimPaymentWebhookEvent(
  supabaseAdmin,
  { provider, eventId, eventType = 'payment_completed', staleAfterMs = WEBHOOK_STALE_PROCESSING_MS }
) {
  const cleanProvider = String(provider || '').trim();
  const cleanEventId = String(eventId || '').trim();
  if (!cleanProvider || !cleanEventId) {
    throw new Error('claimPaymentWebhookEvent requires provider and eventId.');
  }

  const nowIso = new Date().toISOString();
  const { error: insertErr } = await supabaseAdmin.from('payment_webhook_events').insert({
    provider: cleanProvider,
    event_id: cleanEventId,
    event_type: eventType,
    status: 'processing',
    processed_at: nowIso,
  });

  if (!insertErr) {
    return { claimed: true, duplicate: false };
  }

  if (insertErr.code !== '23505') {
    throw insertErr;
  }

  const { data: existing, error: selErr } = await supabaseAdmin
    .from('payment_webhook_events')
    .select('status, processed_at')
    .eq('provider', cleanProvider)
    .eq('event_id', cleanEventId)
    .maybeSingle();

  if (selErr) throw selErr;
  if (!existing) {
    return { claimed: false, duplicate: true };
  }

  if (existing.status === 'processed') {
    return { claimed: false, duplicate: true };
  }

  const ageMs = Date.now() - new Date(existing.processed_at || 0).getTime();
  if (existing.status === 'processing' && ageMs >= staleAfterMs) {
    const { data: reclaimed, error: reclaimErr } = await supabaseAdmin
      .from('payment_webhook_events')
      .update({
        processed_at: nowIso,
        event_type: eventType,
      })
      .eq('provider', cleanProvider)
      .eq('event_id', cleanEventId)
      .eq('status', 'processing')
      .eq('processed_at', existing.processed_at)
      .select('event_id');

    if (!reclaimErr && Array.isArray(reclaimed) && reclaimed.length > 0) {
      return { claimed: true, duplicate: false, reclaimed: true };
    }
  }

  return { claimed: false, duplicate: true, inProgress: existing.status === 'processing' };
}

export async function completePaymentWebhookEvent(supabaseAdmin, { provider, eventId }) {
  await supabaseAdmin
    .from('payment_webhook_events')
    .update({
      status: 'processed',
      processed_at: new Date().toISOString(),
    })
    .eq('provider', String(provider))
    .eq('event_id', String(eventId));
}

export async function releasePaymentWebhookEvent(supabaseAdmin, { provider, eventId }) {
  await supabaseAdmin
    .from('payment_webhook_events')
    .delete()
    .eq('provider', String(provider))
    .eq('event_id', String(eventId))
    .eq('status', 'processing');
}

/**
 * Atomically claims the right to send a subscription receipt email for a given invoice/session key.
 * Guarantees at most 1 email across concurrent Stripe webhooks and `/api/verify-session` polls.
 */
export async function sendSubscriptionReceiptOnce(supabaseAdmin, receiptKey, emailPayload) {
  if (!emailPayload?.userEmail || !receiptKey) {
    return { sent: false, skipped: true };
  }

  const claim = await claimPaymentWebhookEvent(supabaseAdmin, {
    provider: 'receipt_email',
    eventId: String(receiptKey),
    eventType: 'subscription_receipt',
    staleAfterMs: 60 * 1000,
  });

  if (!claim.claimed) {
    return { sent: false, duplicate: true };
  }

  try {
    const res = await sendSubscriptionReceiptEmail({ ...emailPayload, supabaseAdmin });
    if (res && res.success === false && !res.skipped) {
      await releasePaymentWebhookEvent(supabaseAdmin, {
        provider: 'receipt_email',
        eventId: String(receiptKey),
      });
      return { sent: false, error: res.error || 'Email delivery failed' };
    }

    await completePaymentWebhookEvent(supabaseAdmin, {
      provider: 'receipt_email',
      eventId: String(receiptKey),
    });
    return { sent: Boolean(res?.success), skipped: Boolean(res?.skipped), duplicate: false };
  } catch (err) {
    await releasePaymentWebhookEvent(supabaseAdmin, {
      provider: 'receipt_email',
      eventId: String(receiptKey),
    }).catch(() => {});
    throw err;
  }
}

/**
 * Idempotent multi-gateway fulfillment for both Subscriptions and AI Credit Packs.
 */
export async function fulfillVerifiedGatewayOrder({
  supabaseAdmin,
  provider,
  eventId,
  eventType,
  parsedOrder,
  paidAmountUsd,
  customerEmail = '',
}) {
  if (!parsedOrder) {
    throw new Error('Invalid or unsigned order token.');
  }

  // 1. Price Integrity Check before claiming idempotency slot
  if (
    paidAmountUsd !== null &&
    paidAmountUsd !== undefined &&
    Number(paidAmountUsd) + 0.5 < parsedOrder.expectedUsd
  ) {
    throw new Error(
      `Underpayment rejected: received $${paidAmountUsd}, expected $${parsedOrder.expectedUsd}.`
    );
  }

  // 2. Atomic Claim-First Idempotency Guard
  const claim = await claimPaymentWebhookEvent(supabaseAdmin, {
    provider,
    eventId: String(eventId),
    eventType: eventType || 'payment_completed',
  });

  if (!claim.claimed) {
    return { ok: true, duplicate: true };
  }

  try {
    // 3. Resolve Target User UUID (O(1) RPC + full-pagination fallback)
    let targetUserId = parsedOrder.userId;
    if (!targetUserId && customerEmail) {
      targetUserId = await resolveAuthUserIdByEmail(supabaseAdmin, customerEmail);
    }

    if (!targetUserId) {
      throw new Error('Could not resolve user account for payment fulfillment.');
    }

    // 4A. AI Credit Pack Fulfillment
    if (parsedOrder.kind === 'ai') {
      const { error: rpcErr } = await supabaseAdmin.rpc('add_ai_credits', {
        p_user_id: targetUserId,
        p_credits: parsedOrder.credits,
        p_reference_id: `${provider}_${eventId}`,
        p_description: `Purchased AI Recharge (${provider.toUpperCase()}): ${parsedOrder.credits} credits (${parsedOrder.packageId})`,
      });
      if (rpcErr) {
        throw new Error(rpcErr.message || 'Failed to add AI credits.');
      }

      try {
        await supabaseAdmin.from('analytics_events').insert({
          event_name: 'purchase',
          page_path: `/webhooks/${provider}`,
          metadata: {
            provider,
            type: 'ai_recharge',
            user_id: targetUserId,
            email: customerEmail || undefined,
            credits: parsedOrder.credits,
            amount_usd: parsedOrder.expectedUsd,
          },
        });
      } catch {
        // Non-blocking analytics telemetry
      }
    } else {
      // 4B. Pro / Starter Subscription Pass Fulfillment
      const periodEnd = new Date(
        Date.now() + parsedOrder.durationDays * 24 * 60 * 60 * 1000
      ).toISOString();

      const { error: upsertErr } = await supabaseAdmin.from('user_settings').upsert(
        {
          user_id: targetUserId,
          plan: parsedOrder.plan,
          billing_cycle: parsedOrder.cycle,
          subscription_status: 'active',
          current_period_end: periodEnd,
          cancel_at_period_end: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (upsertErr) {
        throw new Error(upsertErr.message || 'Failed to update user subscription settings.');
      }

      try {
        await supabaseAdmin.from('analytics_events').insert({
          event_name: 'subscription_paid',
          page_path: `/webhooks/${provider}`,
          metadata: {
            provider,
            plan: parsedOrder.plan,
            cycle: parsedOrder.cycle,
            user_id: targetUserId,
            email: customerEmail || undefined,
            amount_usd: parsedOrder.expectedUsd,
          },
        });
      } catch {
        // Non-blocking analytics telemetry
      }

      if (customerEmail) {
        await sendSubscriptionReceiptOnce(supabaseAdmin, `${provider}_${eventId}`, {
          userEmail: customerEmail,
          planName:
            parsedOrder.plan === 'starter' ? '0machine Starter' : '0machine Pro Workshop',
          billingCycle: parsedOrder.cycle,
          amountPaid: `$${parsedOrder.expectedUsd}.00`,
          nextBillingDate: periodEnd,
          invoiceId: `${provider.toUpperCase()}-${eventId}`,
        }).catch(() => {});
      }
    }

    // 5. Finalize Idempotency Row
    await completePaymentWebhookEvent(supabaseAdmin, {
      provider,
      eventId: String(eventId),
    });

    return { ok: true, duplicate: false, userId: targetUserId };
  } catch (err) {
    await releasePaymentWebhookEvent(supabaseAdmin, {
      provider,
      eventId: String(eventId),
    }).catch(() => {});
    throw err;
  }
}
