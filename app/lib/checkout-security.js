import { normalizeOrigin as normalizeOriginGuarded, resolveSafeRedirectOrigin } from './staging-guard.js';

export const normalizeOrigin = normalizeOriginGuarded;

export function resolveSafeCheckoutOrigin(candidateOrigin, env = process.env) {
  return resolveSafeRedirectOrigin(candidateOrigin, env);
}

// Canonical Stripe Subscription Price IDs
export const STRIPE_PRICES = {
  PRO_MONTHLY: process.env.STRIPE_PRO_MONTHLY_PRICE_ID || 'price_1TuaQPGNkz6GTxuMEEjO6kny',
  PRO_ANNUAL: process.env.STRIPE_PRO_ANNUAL_PRICE_ID || 'price_1U0sHkGNkz6GTxuMW2LnYzpW',
  STARTER_MONTHLY: process.env.STRIPE_STARTER_MONTHLY_PRICE_ID || 'price_1TAtn4GNkz6GTxuMwTn9DjU3',
  STARTER_ANNUAL: process.env.STRIPE_STARTER_ANNUAL_PRICE_ID || 'price_1U0sHpGNkz6GTxuMMsaB6NUp',
};

export function getAllowedStripePriceMap() {
  return new Map([
    [STRIPE_PRICES.PRO_MONTHLY, { priceId: STRIPE_PRICES.PRO_MONTHLY, plan: 'pro', cycle: 'monthly' }],
    [STRIPE_PRICES.PRO_ANNUAL, { priceId: STRIPE_PRICES.PRO_ANNUAL, plan: 'pro', cycle: 'annual' }],
    [STRIPE_PRICES.STARTER_MONTHLY, { priceId: STRIPE_PRICES.STARTER_MONTHLY, plan: 'starter', cycle: 'monthly' }],
    [STRIPE_PRICES.STARTER_ANNUAL, { priceId: STRIPE_PRICES.STARTER_ANNUAL, plan: 'starter', cycle: 'annual' }],
  ]);
}

export function extractBearerToken(req) {
  const authHeader = req?.headers?.get?.('authorization') || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  return null;
}

export function resolveCanonicalStripePrice({ plan = 'pro', cycle = 'monthly', requestedPriceId } = {}) {
  const allowedMap = getAllowedStripePriceMap();

  if (requestedPriceId !== undefined && requestedPriceId !== null && String(requestedPriceId).trim() !== '') {
    const trimmed = String(requestedPriceId).trim();
    const matched = allowedMap.get(trimmed);
    if (!matched) {
      return {
        ok: false,
        error: 'Unsupported or unauthorized Stripe priceId.',
      };
    }
    return {
      ok: true,
      priceId: matched.priceId,
      plan: matched.plan,
      cycle: matched.cycle,
    };
  }

  const normalizedPlan = plan === 'starter' ? 'starter' : 'pro';
  const normalizedCycle = cycle === 'annual' ? 'annual' : 'monthly';

  let priceId = STRIPE_PRICES.PRO_MONTHLY;
  if (normalizedPlan === 'pro' && normalizedCycle === 'annual') {
    priceId = STRIPE_PRICES.PRO_ANNUAL;
  } else if (normalizedPlan === 'starter' && normalizedCycle === 'annual') {
    priceId = STRIPE_PRICES.STARTER_ANNUAL;
  } else if (normalizedPlan === 'starter') {
    priceId = STRIPE_PRICES.STARTER_MONTHLY;
  }

  return {
    ok: true,
    priceId,
    plan: normalizedPlan,
    cycle: normalizedCycle,
  };
}

export function resolveCanonicalAiPack(packageId, canonicalPacks) {
  if (!canonicalPacks || typeof canonicalPacks !== 'object') {
    return { ok: false, error: 'AI credit packages are unavailable.' };
  }
  if (typeof packageId !== 'string' || !packageId.trim()) {
    return { ok: false, error: 'Unsupported or invalid AI credit packageId.' };
  }
  const key = packageId.trim();
  if (!Object.prototype.hasOwnProperty.call(canonicalPacks, key)) {
    return { ok: false, error: 'Unsupported or invalid AI credit packageId.' };
  }
  return { ok: true, pack: canonicalPacks[key] };
}
