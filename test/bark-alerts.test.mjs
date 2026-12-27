import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BARK_ADMIN_CONSOLE_URL,
  BARK_ADMIN_ICON_URL,
  DEFAULT_BARK_LEVEL,
  DEFAULT_BARK_SERVER_URL,
  DEFAULT_BARK_SOUND,
  DEFAULT_BARK_VOLUME,
  formatBarkSalePayload,
  isBarkConfigured,
  resolveBarkPushEndpoint,
  sendBarkNotification,
  sendSaleChaChingBark,
} from '../app/lib/bark-alerts.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function withBarkEnv(envPatch, fn) {
  const keys = ['BARK_DEVICE_KEY', 'BARK_SERVER_URL', 'BARK_SOUND', 'BARK_LEVEL', 'BARK_VOLUME'];
  const prev = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  try {
    for (const k of keys) {
      if (k in envPatch) {
        if (envPatch[k] === undefined) delete process.env[k];
        else process.env[k] = envPatch[k];
      }
    }
    return fn();
  } finally {
    for (const k of keys) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
}

test('public/sounds/0machine_alert.caf and 0machine_alert.mp3 exist with valid format and size', () => {
  const cafPath = path.join(ROOT, 'public/sounds/0machine_alert.caf');
  assert.equal(fs.existsSync(cafPath), true, 'Expected public/sounds/0machine_alert.caf to exist');
  const buf = fs.readFileSync(cafPath);
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'caff', 'Expected Core Audio Format header');
  assert.ok(buf.length >= 20 * 1024 && buf.length <= 1024 * 1024, `Unexpected 0machine_alert.caf size: ${buf.length}`);

  const mp3Path = path.join(ROOT, 'public/sounds/0machine_alert.mp3');
  assert.equal(fs.existsSync(mp3Path), true, 'Expected public/sounds/0machine_alert.mp3 to exist');
  const mp3Buf = fs.readFileSync(mp3Path);
  assert.ok(mp3Buf.length > 10 * 1024, `Unexpected 0machine_alert.mp3 size: ${mp3Buf.length}`);
});

test('resolveBarkPushEndpoint handles default and custom server URLs', () => {
  withBarkEnv({ BARK_SERVER_URL: undefined }, () => {
    assert.equal(resolveBarkPushEndpoint(), `${DEFAULT_BARK_SERVER_URL}/push`);
  });
  withBarkEnv({ BARK_SERVER_URL: 'https://bark.example.com///' }, () => {
    assert.equal(resolveBarkPushEndpoint(), 'https://bark.example.com/push');
  });
  withBarkEnv({ BARK_SERVER_URL: 'https://bark.example.com/push/' }, () => {
    assert.equal(resolveBarkPushEndpoint(), 'https://bark.example.com/push');
  });
});

test('formatBarkSalePayload formats USD sale with 0machine_alert sound, icon, group, url, critical level, and volume', () => {
  withBarkEnv({ BARK_SOUND: undefined, BARK_LEVEL: undefined, BARK_VOLUME: undefined }, () => {
    const payload = formatBarkSalePayload({
      amountUsd: 59,
      currency: 'USD',
      productLabel: 'Starter (annual)',
      customerEmail: 'maker@example.com',
    });

    assert.equal(payload.title, '0Machine Sale +$59.00');
    assert.equal(payload.body, 'Starter (annual) · maker@example.com');
    assert.equal(payload.sound, DEFAULT_BARK_SOUND);
    assert.equal(payload.sound, '0machine_alert');
    assert.equal(payload.icon, BARK_ADMIN_ICON_URL);
    assert.equal(payload.group, '0Machine Sales');
    assert.equal(payload.url, BARK_ADMIN_CONSOLE_URL);
    assert.equal(payload.level, DEFAULT_BARK_LEVEL);
    assert.equal(payload.level, 'critical');
    assert.equal(payload.volume, DEFAULT_BARK_VOLUME);
    assert.equal(payload.volume, 8);
  });
});

test('sendBarkNotification cleanly skips with zero network calls when unconfigured', async () => {
  let called = false;
  await withBarkEnv({ BARK_DEVICE_KEY: undefined }, async () => {
    assert.equal(isBarkConfigured(), false);
    const res = await sendBarkNotification({
      title: 'Test',
      body: 'Body',
      fetchImpl: async () => {
        called = true;
        throw new Error('Should not be called');
      },
    });
    assert.deepEqual(res, { sent: false, skipped: true, reason: 'bark_unconfigured' });
  });
  assert.equal(called, false);
});

test('sendSaleChaChingBark sends JSON POST to Bark endpoint for single and multiple keys', async () => {
  let capturedUrl = null;
  let capturedOpts = null;

  await withBarkEnv({ BARK_DEVICE_KEY: 'test-key-1', BARK_SERVER_URL: undefined, BARK_SOUND: undefined }, async () => {
    assert.equal(isBarkConfigured(), true);
    const res = await sendSaleChaChingBark({
      amountUsd: 59,
      currency: 'USD',
      productLabel: 'Starter (annual)',
      customerEmail: 'buyer@example.com',
      fetchImpl: async (url, opts) => {
        capturedUrl = url;
        capturedOpts = opts;
        return new Response(JSON.stringify({ code: 200, message: 'success', timestamp: 1700000000 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    });
    assert.deepEqual(res, { sent: true, timestamp: 1700000000 });
  });

  assert.equal(capturedUrl, 'https://api.day.app/push');
  assert.equal(capturedOpts.method, 'POST');
  assert.equal(capturedOpts.headers['Content-Type'], 'application/json; charset=utf-8');

  const parsed = JSON.parse(capturedOpts.body);
  assert.equal(parsed.device_key, 'test-key-1');
  assert.equal(parsed.sound, '0machine_alert');
  assert.equal(parsed.icon, BARK_ADMIN_ICON_URL);
  assert.equal(parsed.group, '0Machine Sales');
  assert.equal(parsed.url, BARK_ADMIN_CONSOLE_URL);
  assert.equal(parsed.level, 'critical');
  assert.equal(parsed.volume, 8);
  assert.equal(parsed.title, '0Machine Sale +$59.00');
  assert.equal(parsed.body, 'Starter (annual) · buyer@example.com');

  let multiBody = null;
  await withBarkEnv({ BARK_DEVICE_KEY: 'k1, k2' }, async () => {
    await sendSaleChaChingBark({
      amountUsd: 19,
      productLabel: 'Pro (monthly)',
      customerEmail: 'team@example.com',
      fetchImpl: async (_url, opts) => {
        multiBody = JSON.parse(opts.body);
        return new Response(JSON.stringify({ code: 200, timestamp: 1700000001 }), { status: 200 });
      },
    });
  });
  assert.deepEqual(multiBody.device_keys, ['k1', 'k2']);
  assert.equal(multiBody.device_key, undefined);
});

test('Stripe webhook and Admin API wire Bark Cha-Ching alerts safely', () => {
  const stripeSrc = fs.readFileSync(
    path.join(ROOT, 'app/api/webhooks/stripe/route.js'),
    'utf8'
  );
  assert.match(stripeSrc, /import\s+\{\s*sendSaleChaChingBark\s*\}\s+from\s+'\.\.\/\.\.\/\.\.\/lib\/bark-alerts\.js'/);
  const webhookCalls = stripeSrc.match(/await\s+sendSaleChaChingBark\(/g) || [];
  assert.equal(webhookCalls.length, 2, 'Expected Bark Cha-Ching calls for subscription and ai_recharge');
  assert.match(stripeSrc, /Bark sale alert warning/);
  assert.match(stripeSrc, /Bark recharge alert warning/);

  const adminApiSrc = fs.readFileSync(
    path.join(ROOT, 'app/api/admin/console/route.js'),
    'utf8'
  );
  assert.match(adminApiSrc, /sendSaleChaChingBark/);
  assert.match(adminApiSrc, /isBarkConfigured\(\)/);
  assert.match(adminApiSrc, /if\s+\(action\s*===\s*'test_bark_chaching'\)/);
});
