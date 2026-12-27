import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildUnsubscribeUrl,
  createUnsubscribeToken,
  parseContactsCsv,
  renderBrandedEmail,
  verifyUnsubscribeToken,
} from '../app/lib/email-templates.js';
import {
  EMAIL_PROVIDER_IDS,
  buildRawMimeEmail,
  maskSecret,
  sendViaProvider,
} from '../app/lib/email-providers.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('EMAIL_PROVIDER_IDS supports exact 6 providers', () => {
  assert.deepEqual(EMAIL_PROVIDER_IDS, [
    'aws_ses',
    'resend',
    'brevo',
    'sendgrid',
    'postmark',
    'mailgun',
  ]);
  assert.equal(EMAIL_PROVIDER_IDS.length, 6);
  assert.equal(maskSecret('SG.abcdefghijklmnop'), '••••mnop');
});

test('parseContactsCsv handles headers, plain lines, deduplication, and invalid entries', () => {
  const csvWithHeaders = [
    'email,first_name,full_name',
    'Alice@Example.com,Alice,Alice Smith',
    'bob@shop.io,,Bob Woodworker',
    'alice@example.com,Alice Dup,Alice Smith',
    'not-an-email,Bad,Row',
    'carol@laser.dev,Carol,',
  ].join('\n');

  const res = parseContactsCsv(csvWithHeaders);
  assert.equal(res.contacts.length, 3);
  assert.equal(res.duplicateCount, 1);
  assert.equal(res.invalidCount, 1);
  assert.equal(res.contacts[0].email, 'alice@example.com');
  assert.equal(res.contacts[0].first_name, 'Alice');
  assert.equal(res.contacts[1].first_name, 'Bob');

  const plain = parseContactsCsv('one@test.com\ntwo@test.com\none@test.com');
  assert.equal(plain.contacts.length, 2);
  assert.equal(plain.duplicateCount, 1);
});

test('unsubscribe HMAC tokens validate cleanly and reject tampering', () => {
  const token = createUnsubscribeToken('buyer@0machine.com');
  assert.equal(token.length, 32);
  assert.equal(verifyUnsubscribeToken('buyer@0machine.com', token), true);
  assert.equal(verifyUnsubscribeToken('BUYER@0machine.com', token), true);
  assert.equal(verifyUnsubscribeToken('other@0machine.com', token), false);
  assert.equal(verifyUnsubscribeToken('buyer@0machine.com', '0'.repeat(32)), false);

  const url = buildUnsubscribeUrl('buyer@0machine.com', 'https://www.0machine.com');
  assert.match(url, /^https:\/\/www\.0machine\.com\/api\/email\/unsubscribe\?email=/);
  assert.match(url, /token=[0-9a-f]{32}/);
});

test('renderBrandedEmail escapes HTML, interpolates first_name, and embeds unsubscribe link', () => {
  const rendered = renderBrandedEmail({
    subject: 'Hi {{first_name}}',
    previewText: 'Test preview',
    badge: 'VIP OFFER',
    headline: 'Hello {{first_name}} <script>alert(1)</script>',
    bodyParagraphs: ['Line 1 for {{first_name}}', '<b>bold?</b>'],
    ctaLabel: 'Open →',
    ctaUrl: 'https://app.0machine.com',
    firstName: 'Anouar',
    toEmail: 'anouar@0machine.com',
  });

  assert.equal(rendered.subject, 'Hi Anouar');
  assert.match(rendered.html, /Hello Anouar/);
  assert.doesNotMatch(rendered.html, /<script>alert\(1\)<\/script>/);
  assert.match(rendered.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(rendered.html, /\/api\/email\/unsubscribe\?email=anouar%400machine\.com/);
  assert.match(rendered.text, /Line 1 for Anouar/);
});

test('buildRawMimeEmail includes RFC 8058 List-Unsubscribe headers', () => {
  const raw = buildRawMimeEmail({
    fromName: '0Machine · Cut',
    fromEmail: '0machine@cooldelo.com',
    toEmail: 'maker@example.com',
    subject: 'Hello Maker',
    html: '<p>Hi</p>',
    text: 'Hi',
    unsubscribeUrl: 'https://www.0machine.com/api/email/unsubscribe?email=maker%40example.com&token=abc',
  });
  assert.match(raw, /List-Unsubscribe: <https:\/\/www\.0machine\.com\/api\/email\/unsubscribe/);
  assert.match(raw, /List-Unsubscribe-Post: List-Unsubscribe=One-Click/);
  assert.match(raw, /multipart\/alternative/);
});

test('sendViaProvider dispatches proper payloads for Resend, Brevo, SendGrid, Postmark, and Mailgun', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'sg-msg-1' },
      json: async () => ({ id: 'msg-1', messageId: 'brv-1', MessageID: 'pm-1' }),
    };
  };

  const baseMsg = {
    toEmail: 'maker@example.com',
    subject: 'Test',
    html: '<p>Test</p>',
    text: 'Test',
    unsubscribeUrl: 'https://www.0machine.com/api/email/unsubscribe?test=1',
  };

  assert.equal((await sendViaProvider({ id: 'resend', secrets: { apiKey: 're_test' } }, baseMsg, { fetchImpl: mockFetch })).ok, true);
  assert.equal((await sendViaProvider({ id: 'brevo', secrets: { apiKey: 'xkeysib_test' } }, baseMsg, { fetchImpl: mockFetch })).ok, true);
  assert.equal((await sendViaProvider({ id: 'sendgrid', secrets: { apiKey: 'SG.test' } }, baseMsg, { fetchImpl: mockFetch })).ok, true);
  assert.equal((await sendViaProvider({ id: 'postmark', secrets: { serverToken: 'pm_test' } }, baseMsg, { fetchImpl: mockFetch })).ok, true);
  assert.equal((await sendViaProvider({ id: 'mailgun', secrets: { apiKey: 'mg_test' }, publicConfig: { domain: 'mail.0machine.com', region: 'us' } }, baseMsg, { fetchImpl: mockFetch })).ok, true);

  assert.equal(calls.length, 5);
  assert.match(calls[0].url, /api\.resend\.com\/emails/);
  assert.match(calls[1].url, /api\.brevo\.com\/v3\/smtp\/email/);
  assert.match(calls[2].url, /api\.sendgrid\.com\/v3\/mail\/send/);
  assert.match(calls[3].url, /api\.postmarkapp\.com\/email/);
  assert.match(calls[4].url, /api\.mailgun\.net\/v3\/mail\.0machine\.com\/messages/);
});

test('Email Studio API routes, cron, and Stripe hooks are properly wired', () => {
  const adminEmailRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/route.js'), 'utf8');
  assert.match(adminEmailRoute, /requireAdmin/);
  assert.match(adminEmailRoute, /encryptGatewaySecrets/);
  assert.match(adminEmailRoute, /import_contacts/);
  assert.match(adminEmailRoute, /dispatch_batch/);

  const aiWriteRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/ai-write/route.js'), 'utf8');
  assert.match(aiWriteRoute, /qwen\/qwen3\.8-27b/);
  assert.match(aiWriteRoute, /openai\/gpt-oss-20b/);
  assert.match(aiWriteRoute, /GROQ_API_KEY/);

  const unsubRoute = fs.readFileSync(path.join(ROOT, 'app/api/email/unsubscribe/route.js'), 'utf8');
  assert.match(unsubRoute, /verifyUnsubscribeToken/);
  assert.match(unsubRoute, /export async function GET/);
  assert.match(unsubRoute, /export async function POST/);

  const dispatchRoute = fs.readFileSync(path.join(ROOT, 'app/api/internal/email-dispatch/route.js'), 'utf8');
  assert.match(dispatchRoute, /CRON_SECRET/);
  assert.match(dispatchRoute, /dispatchEmailQueueBatch/);

  const checkoutRoute = fs.readFileSync(path.join(ROOT, 'app/api/checkout-session/route.js'), 'utf8');
  assert.match(checkoutRoute, /recordCheckoutAttempt/);

  const webhookRoute = fs.readFileSync(path.join(ROOT, 'app/api/webhooks/stripe/route.js'), 'utf8');
  assert.match(webhookRoute, /markCheckoutRecovered/);
  assert.match(webhookRoute, /handleCheckoutExpired/);
  assert.match(webhookRoute, /case 'checkout\.session\.expired'/);

  const vercelJson = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
  assert.match(vercelJson, /\/api\/internal\/email-dispatch/);
});
