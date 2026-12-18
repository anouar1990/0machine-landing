import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTION_SUPABASE_REF,
  STAGING_SUPABASE_REF,
  resolveEnvironmentIdentity,
} from '../app/lib/environment-identity.js';

const STAGING_URL = `https://${STAGING_SUPABASE_REF}.supabase.co`;
const PROD_URL = `https://${PRODUCTION_SUPABASE_REF}.supabase.co`;

function assertNoSecrets(obj) {
  const serialized = JSON.stringify(obj);
  for (const forbidden of ['sk_live_', 'sk_test_', 'pk_live_', 'pk_test_', 'whsec_', 'eyJ', 'service_role']) {
    assert.equal(serialized.includes(forbidden), false, `Identity payload leaked "${forbidden}"`);
  }
}

test('0machine-landing environment identity covers local_test, staging, production, mismatch, and unknown', () => {
  const local = resolveEnvironmentIdentity({
    hostname: 'localhost',
    origin: 'http://localhost:3000',
    deploymentEnv: 'development',
    supabaseUrl: STAGING_URL,
    stripePublishableKey: 'pk_test_abc',
  });
  assert.equal(local.status, 'local_test');
  assertNoSecrets(local);

  const staging = resolveEnvironmentIdentity({
    hostname: '0machine-landing-git-staging.vercel.app',
    deploymentEnv: 'preview',
    supabaseUrl: STAGING_URL,
    stripeGatewayMode: 'test',
  });
  assert.equal(staging.status, 'staging');
  assertNoSecrets(staging);

  const prod = resolveEnvironmentIdentity({
    hostname: 'www.0machine.com',
    deploymentEnv: 'production',
    supabaseUrl: PROD_URL,
    stripePublishableKey: 'pk_live_abc',
  });
  assert.equal(prod.status, 'production');
  assertNoSecrets(prod);

  const mismatch1 = resolveEnvironmentIdentity({
    hostname: '0machine-landing-git-staging.vercel.app',
    deploymentEnv: 'preview',
    supabaseUrl: PROD_URL,
  });
  assert.equal(mismatch1.status, 'mismatch');
  assert.equal(mismatch1.isSafe, false);
  assertNoSecrets(mismatch1);

  const mismatch2 = resolveEnvironmentIdentity({
    hostname: 'www.0machine.com',
    deploymentEnv: 'production',
    supabaseUrl: STAGING_URL,
  });
  assert.equal(mismatch2.status, 'mismatch');
  assert.equal(mismatch2.isSafe, false);
  assertNoSecrets(mismatch2);

  const mismatch3 = resolveEnvironmentIdentity({
    hostname: 'www.0machine.com',
    deploymentEnv: 'production',
    supabaseUrl: PROD_URL,
    stripeGatewayMode: 'test',
  });
  assert.equal(mismatch3.status, 'mismatch');
  assert.equal(mismatch3.isSafe, false);
  assertNoSecrets(mismatch3);

  const unknown = resolveEnvironmentIdentity({
    hostname: 'mystery.example.org',
    deploymentEnv: '',
    supabaseUrl: '',
  });
  assert.equal(unknown.status, 'unknown');
  assert.equal(unknown.badgeLabel, 'UNKNOWN ENVIRONMENT — STOP');
  assert.equal(unknown.isSafe, false);
  assertNoSecrets(unknown);
});
