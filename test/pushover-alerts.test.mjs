import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PUSHOVER_ENDPOINT,
  SHOPIFY_CHACHING_SOUND,
  formatSaleChaChingPayload,
  isPushoverConfigured,
  sendPushoverNotification,
  sendSaleChaChingPush,
} from '../app/lib/pushover-alerts.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function withPushoverEnv(token, user, fn) {
  const prevToken = process.env.PUSHOVER_APP_TOKEN;
  const prevUser = process.env.PUSHOVER_USER_KEY;
  try {
    if (token === undefined) delete process.env.PUSHOVER_APP_TOKEN;
    else process.env.PUSHOVER_APP_TOKEN = token;
    if (user === undefined) delete process.env.PUSHOVER_USER_KEY;
    else process.env.PUSHOVER_USER_KEY = user;
    return fn();
  } finally {
    if (prevToken === undefined) delete process.env.PUSHOVER_APP_TOKEN;
    else process.env.PUSHOVER_APP_TOKEN = prevToken;
    if (prevUser === undefined) delete process.env.PUSHOVER_USER_KEY;
    else process.env.PUSHOVER_USER_KEY = prevUser;
  }
}

test('formatSaleChaChingPayload formats USD sale with cashregister sound and admin URL', () => {
  const payload = formatSaleChaChingPayload({
    amountUsd: 59,
    currency: 'USD',
    productLabel: 'Starter (annual)',
    customerEmail: 'maker@example.com',
  });

  assert.equal(payload.title, '0Machine Sale +$59.00');
  assert.equal(payload.message, 'Starter (annual) · maker@example.com');
  assert.equal(payload.sound, SHOPIFY_CHACHING_SOUND);
  assert.equal(payload.sound, 'cashregister');
  assert.equal(payload.url, 'https://www.0machine.com/admin');
  assert.equal(payload.url_title, 'Open Admin Console');
  assert.equal(payload.priority, 0);

  const fallbackPayload = formatSaleChaChingPayload({
    amountUsd: 19,
    currency: 'EUR',
    productLabel: 'Pro (monthly)',
    customerEmail: '',
  });
  assert.equal(fallbackPayload.title, '0Machine Sale +19.00 EUR');
  assert.equal(fallbackPayload.message, 'Pro (monthly) · New customer');
});

test('sendPushoverNotification cleanly skips with zero network calls when unconfigured', async () => {
  let called = false;
  await withPushoverEnv(undefined, undefined, async () => {
    assert.equal(isPushoverConfigured(), false);
    const res = await sendPushoverNotification({
      title: 'Test',
      message: 'Body',
      fetchImpl: async () => {
        called = true;
        throw new Error('Should not be called');
      },
    });
    assert.deepEqual(res, { sent: false, skipped: true, reason: 'pushover_unconfigured' });
  });
  assert.equal(called, false);
});

test('sendSaleChaChingPush sends form-encoded POST with sound=cashregister when configured', async () => {
  let capturedUrl = null;
  let capturedOpts = null;

  await withPushoverEnv('test-app-token', 'test-user-key', async () => {
    assert.equal(isPushoverConfigured(), true);
    const res = await sendSaleChaChingPush({
      amountUsd: 59,
      currency: 'USD',
      productLabel: 'Starter (annual)',
      customerEmail: 'buyer@example.com',
      fetchImpl: async (url, opts) => {
        capturedUrl = url;
        capturedOpts = opts;
        return new Response(JSON.stringify({ status: 1, request: 'req_123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    });
    assert.deepEqual(res, { sent: true, requestId: 'req_123' });
  });

  assert.equal(capturedUrl, PUSHOVER_ENDPOINT);
  assert.equal(capturedOpts.method, 'POST');
  assert.equal(capturedOpts.headers['Content-Type'], 'application/x-www-form-urlencoded');

  const params = new URLSearchParams(capturedOpts.body);
  assert.equal(params.get('token'), 'test-app-token');
  assert.equal(params.get('user'), 'test-user-key');
  assert.equal(params.get('sound'), 'cashregister');
  assert.equal(params.get('title'), '0Machine Sale +$59.00');
  assert.equal(params.get('message'), 'Starter (annual) · buyer@example.com');
  assert.equal(params.get('url'), 'https://www.0machine.com/admin');
});

test('Stripe webhook, Admin API, and Admin Console wire Cha-Ching audio & Pushover safely', () => {
  const stripeSrc = fs.readFileSync(
    path.join(ROOT, 'app/api/webhooks/stripe/route.js'),
    'utf8'
  );
  assert.match(stripeSrc, /import\s+\{\s*sendSaleChaChingPush\s*\}\s+from\s+'\.\.\/\.\.\/\.\.\/lib\/pushover-alerts\.js'/);
  const webhookCalls = stripeSrc.match(/await\s+sendSaleChaChingPush\(/g) || [];
  assert.equal(webhookCalls.length, 2, 'Expected Pushover Cha-Ching calls for subscription and ai_recharge');
  assert.match(stripeSrc, /Pushover sale alert warning/);
  assert.match(stripeSrc, /Pushover recharge alert warning/);

  const adminApiSrc = fs.readFileSync(
    path.join(ROOT, 'app/api/admin/console/route.js'),
    'utf8'
  );
  assert.match(adminApiSrc, /if\s+\(action\s*===\s*'test_pushover_chaching'\)/);
  assert.match(adminApiSrc, /isPushoverConfigured\(\)/);

  const adminPageSrc = fs.readFileSync(
    path.join(ROOT, 'app/admin/page.js'),
    'utf8'
  );
  assert.match(adminPageSrc, /const\s+audioCtxRef\s*=\s*useRef\(null\)/);
  assert.match(adminPageSrc, /2093\.0/);
  assert.match(adminPageSrc, /4186\.0/);
  assert.match(adminPageSrc, /"bandpass"/);
  assert.match(adminPageSrc, /test_pushover_chaching/);
});
