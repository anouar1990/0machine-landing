export const PRODUCTION_SUPABASE_REF = 'kfydsuuelaxaffntdjxh';
export const DEFAULT_PRODUCTION_SUPABASE_URL = `https://${PRODUCTION_SUPABASE_REF}.supabase.co`;

export const PRODUCTION_ALLOWED_ORIGINS = new Set([
  'https://app.0machine.com',
  'https://www.0machine.com',
  'https://0machine.com',
]);

export function isStagingOrPreviewEnv(env = process.env) {
  if (!env || typeof env !== 'object') return false;
  return (
    env.VERCEL_ENV === 'preview' ||
    env.NEXT_PUBLIC_APP_ENV === 'staging' ||
    env.APP_ENV === 'staging'
  );
}

export function normalizeOrigin(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function assertSafeSupabaseConfig({
  url,
  anonKey,
  serviceRoleKey,
  requireAnonKey = false,
  env = process.env,
} = {}) {
  const trimmedUrl = typeof url === 'string' ? url.trim() : '';

  if (isStagingOrPreviewEnv(env)) {
    if (!trimmedUrl) {
      throw new Error(
        'Staging misconfiguration: NEXT_PUBLIC_SUPABASE_URL is required in preview/staging environments.'
      );
    }
    if (trimmedUrl.includes(PRODUCTION_SUPABASE_REF)) {
      throw new Error(
        `Staging isolation violation: preview/staging cannot point to production Supabase (${PRODUCTION_SUPABASE_REF}).`
      );
    }
    if (requireAnonKey && (!anonKey || !String(anonKey).trim())) {
      throw new Error(
        'Staging misconfiguration: NEXT_PUBLIC_SUPABASE_ANON_KEY is required in preview/staging environments.'
      );
    }
  }

  return {
    url: trimmedUrl || DEFAULT_PRODUCTION_SUPABASE_URL,
    anonKey,
    serviceRoleKey,
  };
}

export function assertSafeStripeConfig({
  secretKey,
  publishableKey,
  env = process.env,
} = {}) {
  if (!isStagingOrPreviewEnv(env)) return;

  if (typeof secretKey === 'string' && /^(?:sk|rk)_live_/i.test(secretKey.trim())) {
    throw new Error(
      'Staging isolation violation: live Stripe secret keys (sk_live_/rk_live_) are prohibited in preview/staging.'
    );
  }
  if (typeof publishableKey === 'string' && /^pk_live_/i.test(publishableKey.trim())) {
    throw new Error(
      'Staging isolation violation: live Stripe publishable keys (pk_live_) are prohibited in preview/staging.'
    );
  }
}

function collectAllowedStagingOrigins(env) {
  const stagingOrigins = [];
  const addIfNonProd = (raw) => {
    const origin = normalizeOrigin(raw);
    if (origin && !PRODUCTION_ALLOWED_ORIGINS.has(origin) && !stagingOrigins.includes(origin)) {
      stagingOrigins.push(origin);
    }
  };

  addIfNonProd(env?.NEXT_PUBLIC_APP_URL);

  if (typeof env?.ALLOWED_APP_ORIGINS === 'string') {
    for (const part of env.ALLOWED_APP_ORIGINS.split(',')) {
      addIfNonProd(part);
    }
  }

  if (typeof env?.VERCEL_URL === 'string' && env.VERCEL_URL.trim()) {
    const rawVercel = env.VERCEL_URL.trim();
    addIfNonProd(rawVercel.startsWith('http') ? rawVercel : `https://${rawVercel}`);
  }

  return stagingOrigins;
}

export function resolveSafeRedirectOrigin(candidateOrigin, env = process.env) {
  if (isStagingOrPreviewEnv(env)) {
    const allowedStagingOrigins = collectAllowedStagingOrigins(env);
    if (allowedStagingOrigins.length === 0) {
      throw new Error(
        'Staging misconfiguration: NEXT_PUBLIC_APP_URL or ALLOWED_APP_ORIGINS must be configured with an approved staging origin.'
      );
    }

    const primaryStagingOrigin = allowedStagingOrigins[0];
    const parsedCandidateOrigin = normalizeOrigin(candidateOrigin);
    if (parsedCandidateOrigin && allowedStagingOrigins.includes(parsedCandidateOrigin)) {
      return parsedCandidateOrigin;
    }

    return primaryStagingOrigin;
  }

  const envOrigin = normalizeOrigin(env?.NEXT_PUBLIC_APP_URL);
  const fallbackOrigin = envOrigin || 'https://app.0machine.com';
  const parsedCandidateOrigin = normalizeOrigin(candidateOrigin);

  if (!parsedCandidateOrigin) {
    return fallbackOrigin;
  }

  if (
    PRODUCTION_ALLOWED_ORIGINS.has(parsedCandidateOrigin) ||
    (envOrigin && parsedCandidateOrigin === envOrigin)
  ) {
    return parsedCandidateOrigin;
  }

  if (env?.NODE_ENV !== 'production') {
    try {
      const parsed = new URL(parsedCandidateOrigin);
      if (
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        return parsedCandidateOrigin;
      }
    } catch {
      return fallbackOrigin;
    }
  }

  return fallbackOrigin;
}
