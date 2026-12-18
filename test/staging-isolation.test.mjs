import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PRODUCTION_SUPABASE_REF,
  assertSafeStripeConfig,
  assertSafeSupabaseConfig,
  isStagingOrPreviewEnv,
  resolveSafeRedirectOrigin,
} from '../app/lib/staging-guard.js';
import { resolveSafeCheckoutOrigin } from '../app/lib/checkout-security.js';

test('isStagingOrPreviewEnv identifies Vercel preview and staging flags cleanly', () => {
  assert.equal(isStagingOrPreviewEnv({ VERCEL_ENV: 'preview' }), true);
  assert.equal(isStagingOrPreviewEnv({ NEXT_PUBLIC_APP_ENV: 'staging' }), true);
  assert.equal(isStagingOrPreviewEnv({ APP_ENV: 'staging' }), true);
  assert.equal(isStagingOrPreviewEnv({ VERCEL_ENV: 'production' }), false);
  assert.equal(isStagingOrPreviewEnv({}), false);
});

test('assertSafeSupabaseConfig fails closed in staging when URL/key missing or pointing to production', () => {
  assert.throws(
    () =>
      assertSafeSupabaseConfig({
        url: '',
        anonKey: 'anon',
        requireAnonKey: true,
        env: { VERCEL_ENV: 'preview' },
      }),
    /NEXT_PUBLIC_SUPABASE_URL is required/
  );

  assert.throws(
    () =>
      assertSafeSupabaseConfig({
        url: `https://${PRODUCTION_SUPABASE_REF}.supabase.co`,
        anonKey: 'anon',
        requireAnonKey: true,
        env: { NEXT_PUBLIC_APP_ENV: 'staging' },
      }),
    /cannot point to production Supabase/
  );

  assert.throws(
    () =>
      assertSafeSupabaseConfig({
        url: 'https://stagingexample123.supabase.co',
        anonKey: '',
        requireAnonKey: true,
        env: { VERCEL_ENV: 'preview' },
      }),
    /NEXT_PUBLIC_SUPABASE_ANON_KEY is required/
  );

  const okStaging = assertSafeSupabaseConfig({
    url: 'https://stagingexample123.supabase.co',
    anonKey: 'staging-anon-key',
    requireAnonKey: true,
    env: { VERCEL_ENV: 'preview' },
  });
  assert.equal(okStaging.url, 'https://stagingexample123.supabase.co');

  const okProdFallback = assertSafeSupabaseConfig({
    url: '',
    anonKey: '',
    requireAnonKey: false,
    env: { VERCEL_ENV: 'production' },
  });
  assert.equal(okProdFallback.url, `https://${PRODUCTION_SUPABASE_REF}.supabase.co`);
});

test('assertSafeStripeConfig blocks live keys in preview/staging and allows test keys', () => {
  assert.throws(
    () =>
      assertSafeStripeConfig({
        secretKey: 'sk_live_mockvalue_0000',
        publishableKey: 'pk_test_mockvalue_0000',
        env: { VERCEL_ENV: 'preview' },
      }),
    /live Stripe secret keys/
  );

  assert.throws(
    () =>
      assertSafeStripeConfig({
        secretKey: 'rk_live_mockvalue_0000',
        env: { NEXT_PUBLIC_APP_ENV: 'staging' },
      }),
    /live Stripe secret keys/
  );

  assert.throws(
    () =>
      assertSafeStripeConfig({
        secretKey: 'sk_test_mockvalue_0000',
        publishableKey: 'pk_live_mockvalue_0000',
        env: { VERCEL_ENV: 'preview' },
      }),
    /live Stripe publishable keys/
  );

  assert.doesNotThrow(() =>
    assertSafeStripeConfig({
      secretKey: 'sk_test_mockvalue_0000',
      publishableKey: 'pk_test_mockvalue_0000',
      env: { VERCEL_ENV: 'preview' },
    })
  );

  assert.doesNotThrow(() =>
    assertSafeStripeConfig({
      secretKey: 'sk_live_mockvalue_0000',
      publishableKey: 'pk_live_mockvalue_0000',
      env: { VERCEL_ENV: 'production' },
    })
  );
});

test('resolveSafeRedirectOrigin & resolveSafeCheckoutOrigin reject production domains in staging and throw if unconfigured', () => {
  assert.throws(
    () =>
      resolveSafeRedirectOrigin('https://app.0machine.com', {
        VERCEL_ENV: 'preview',
      }),
    /must be configured with an approved staging origin/
  );

  assert.throws(
    () =>
      resolveSafeRedirectOrigin('https://app.0machine.com', {
        VERCEL_ENV: 'preview',
        NEXT_PUBLIC_APP_URL: 'https://app.0machine.com',
      }),
    /must be configured with an approved staging origin/
  );

  const stagingEnv = {
    VERCEL_ENV: 'preview',
    NEXT_PUBLIC_APP_URL: 'https://app-staging.0machine.com',
    ALLOWED_APP_ORIGINS: 'https://app-staging.0machine.com,https://staging.0machine.com',
  };

  assert.equal(
    resolveSafeCheckoutOrigin('https://staging.0machine.com', stagingEnv),
    'https://staging.0machine.com'
  );
  assert.equal(
    resolveSafeCheckoutOrigin('https://app.0machine.com', stagingEnv),
    'https://app-staging.0machine.com'
  );
  assert.equal(
    resolveSafeCheckoutOrigin('https://evil.attacker.com', stagingEnv),
    'https://app-staging.0machine.com'
  );

  // Production unchanged
  assert.equal(
    resolveSafeCheckoutOrigin('https://app.0machine.com', {
      VERCEL_ENV: 'production',
      NODE_ENV: 'production',
    }),
    'https://app.0machine.com'
  );
});
