import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  DEFAULT_EMAIL_BRAND,
  buildUnsubscribeUrl,
  createUnsubscribeToken,
  normalizeBrandProfile,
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
import { parseProviderCredentialsCsv } from '../app/lib/smtp-csv-parser.js';
import {
  buildContactImportGroups,
  normalizeContactsPagination,
  normalizeTagName,
  sanitizeContactItems,
} from '../app/lib/contacts-csv.js';
import {
  LEAD_MAGNET_100_FLOW,
  attributeEmailRevenue,
  provisionLeadMagnetMagicLink,
  resolveDailyCap,
} from '../app/lib/email-flows.js';
import {
  buildClickTrackUrl,
  buildOpenPixelUrl,
  computeEmailAnalytics,
  createTrackingToken,
  isSensitiveAuthUrl,
  verifyTrackingToken,
} from '../app/lib/email-tracking.js';
import {
  EMAIL_SEGMENTS,
  contactMatchesSegment,
  parseAudienceTarget,
} from '../app/lib/email-segments.js';
import { normalizeConsent } from '../app/lib/cookie-consent.js';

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

test('parseProviderCredentialsCsv handles AWS SES SMTP, AWS IAM, and generic SMTP CSV formats', () => {
  const sesSmtpCsv = [
    'IAM User Name,Smtp Username,Smtp Password',
    'ses-smtp-user.0machine,AKIAIOSFODNN7EXAMPLE,wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  ].join('\n');
  const parsedSes = parseProviderCredentialsCsv(sesSmtpCsv, 'aws_ses', 'us-east-1');
  assert.equal(parsedSes.ok, true);
  assert.equal(parsedSes.detectedKind, 'smtp');
  assert.equal(parsedSes.publicConfig.transport, 'smtp');
  assert.equal(parsedSes.publicConfig.smtpHost, 'email-smtp.us-east-1.amazonaws.com');
  assert.equal(parsedSes.publicConfig.smtpPort, 587);
  assert.equal(parsedSes.secrets.smtpUsername, 'AKIAIOSFODNN7EXAMPLE');
  assert.equal(parsedSes.secrets.smtpPassword, 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY');

  const iamCsv = [
    'User name,Access key ID,Secret access key',
    '0machine-ses,AKIAIAMKEY123,SECRETKEY456',
  ].join('\n');
  const parsedIam = parseProviderCredentialsCsv(iamCsv, 'aws_ses', 'us-east-1');
  assert.equal(parsedIam.ok, true);
  assert.equal(parsedIam.detectedKind, 'aws_iam');
  assert.equal(parsedIam.publicConfig.transport, 'api');
  assert.equal(parsedIam.secrets.accessKeyId, 'AKIAIAMKEY123');
  assert.equal(parsedIam.secrets.secretAccessKey, 'SECRETKEY456');

  const genericSmtpCsv = [
    'endpoint,port,username,password,from_email',
    'email-smtp.eu-west-1.amazonaws.com,587,smtp_user_1,smtp_pass_1,hello@mail.0machine.com',
  ].join('\n');
  const parsedGeneric = parseProviderCredentialsCsv(genericSmtpCsv, 'aws_ses', 'us-east-1');
  assert.equal(parsedGeneric.ok, true);
  assert.equal(parsedGeneric.publicConfig.region, 'eu-west-1');
  assert.equal(parsedGeneric.publicConfig.smtpHost, 'email-smtp.eu-west-1.amazonaws.com');
  assert.equal(parsedGeneric.publicConfig.smtpPort, 587);
  assert.equal(parsedGeneric.fromEmail, 'hello@mail.0machine.com');
});

test('sendViaProvider routes to SMTP STARTTLS (587) with List-Unsubscribe headers when configured', async () => {
  let capturedOptions = null;
  let capturedMail = null;
  const mockCreateTransport = (opts) => {
    capturedOptions = opts;
    return {
      sendMail: async (mail) => {
        capturedMail = mail;
        return { messageId: '<smtp-123@0machine.com>' };
      },
      close: () => {},
    };
  };

  const res = await sendViaProvider(
    {
      id: 'aws_ses',
      transport: 'smtp',
      fromName: '0Machine · Cut',
      fromEmail: 'hello@0machine.com',
      publicConfig: {
        region: 'us-east-1',
        smtpHost: 'email-smtp.us-east-1.amazonaws.com',
        smtpPort: 587,
      },
      secrets: {
        smtpUsername: 'AKIA_SMTP_USER',
        smtpPassword: 'SMTP_PASSWORD_VALUE',
      },
    },
    {
      toEmail: 'maker@example.com',
      subject: 'SMTP Test',
      html: '<p>Hi</p>',
      text: 'Hi',
      unsubscribeUrl: 'https://www.0machine.com/api/email/unsubscribe?token=abc',
    },
    { createTransportImpl: mockCreateTransport }
  );

  assert.equal(res.ok, true);
  assert.equal(res.transport, 'smtp');
  assert.equal(capturedOptions.host, 'email-smtp.us-east-1.amazonaws.com');
  assert.equal(capturedOptions.port, 587);
  assert.equal(capturedOptions.secure, false);
  assert.equal(capturedOptions.requireTLS, true);
  assert.equal(capturedOptions.auth.user, 'AKIA_SMTP_USER');
  assert.equal(
    capturedMail.headers['List-Unsubscribe'],
    '<https://www.0machine.com/api/email/unsubscribe?token=abc>'
  );
  assert.equal(
    capturedMail.headers['List-Unsubscribe-Post'],
    'List-Unsubscribe=One-Click'
  );
});

test('DEFAULT_EMAIL_BRAND and normalizeBrandProfile cover company details and sanitization', () => {
  assert.equal(DEFAULT_EMAIL_BRAND.companyName, 'COOLDELO LABS LLC');
  assert.equal(DEFAULT_EMAIL_BRAND.addressLine1, '1209 Mountain Rd Pl NE, Ste R');
  assert.equal(DEFAULT_EMAIL_BRAND.addressLine2, 'Albuquerque, NM 87110, United States');
  assert.equal(DEFAULT_EMAIL_BRAND.supportEmail, 'support@0machine.com');
  assert.equal(DEFAULT_EMAIL_BRAND.ceoName, 'The 0Machine Team');
  assert.doesNotMatch(JSON.stringify(DEFAULT_EMAIL_BRAND), /Anouar/i);
  assert.equal(DEFAULT_EMAIL_BRAND.whatsappUrl, 'https://wa.me/19178143657');
  assert.equal(DEFAULT_EMAIL_BRAND.whatsappLabel, 'Contact us via WhatsApp');
  assert.equal(DEFAULT_EMAIL_BRAND.loveLine, 'Sent with love from 0Machine');

  const fromSnake = normalizeBrandProfile({
    company_name: 'COOLDELO TEST LLC',
    ceo_name: 'Test Team',
    show_ceo_signature: false,
    support_email: 'not-an-email',
    website_url: 'javascript:alert(1)',
    whatsapp_url: '+1 (917) 814-3657',
    whatsapp_label: 'Chat on WhatsApp',
    love_line: 'With love',
  });
  assert.equal(fromSnake.companyName, 'COOLDELO TEST LLC');
  assert.equal(fromSnake.ceoName, 'Test Team');
  assert.equal(fromSnake.showCeoSignature, false);
  assert.equal(fromSnake.supportEmail, 'support@0machine.com');
  assert.equal(fromSnake.websiteUrl, 'https://www.0machine.com');
  assert.equal(fromSnake.whatsappUrl, 'https://wa.me/19178143657');
  assert.equal(fromSnake.whatsappLabel, 'Chat on WhatsApp');
  assert.equal(fromSnake.loveLine, 'With love');
});

test('renderBrandedEmail renders official logo, compact team signature, love line, CAN-SPAM footer without WhatsApp CTA, and escapes XSS', () => {
  const rendered = renderBrandedEmail({
    subject: 'Launch update',
    headline: 'Hello {{first_name}}',
    bodyParagraphs: ['Welcome to 0Machine.'],
    firstName: 'Sam',
    toEmail: 'sam@example.com',
  });

  assert.match(rendered.html, /https:\/\/www\.0machine\.com\/logo\.png/);
  assert.match(rendered.html, /The 0Machine Team/);
  assert.doesNotMatch(rendered.html, /Anouar Kharbache/i);
  assert.doesNotMatch(rendered.html, />\s*AK\s*</);
  assert.match(rendered.html, /Sent with love from 0Machine/);
  assert.doesNotMatch(rendered.html, /Contact us via WhatsApp/i);
  assert.doesNotMatch(rendered.html, /wa\.me/i);
  assert.match(rendered.html, /COOLDELO LABS LLC/);
  assert.match(rendered.html, /1209 Mountain Rd Pl NE, Ste R, Albuquerque, NM 87110, United States/);
  assert.match(rendered.html, /support@0machine\.com/);
  assert.match(rendered.html, /\/privacy/);
  assert.match(rendered.html, /\/terms/);
  assert.match(rendered.text, /The 0Machine Team/);
  assert.doesNotMatch(rendered.text, /WhatsApp:/i);
  assert.doesNotMatch(rendered.text, /wa\.me/i);
  assert.match(rendered.text, /Sent with love from 0Machine/);
  assert.match(rendered.text, /COOLDELO LABS LLC/);
  assert.match(rendered.text, /1209 Mountain Rd Pl NE, Ste R, Albuquerque, NM 87110, United States/);

  const xssRendered = renderBrandedEmail({
    subject: 'Safety check',
    headline: 'Hi',
    bodyParagraphs: ['Body'],
    brand: {
      companyName: '<script>alert(1)</script>',
      ceoName: 'Team <img src=x onerror=alert(1)>',
      whatsappUrl: 'javascript:alert(1)',
      showCeoSignature: true,
    },
  });
  assert.doesNotMatch(xssRendered.html, /<script>alert\(1\)<\/script>/);
  assert.doesNotMatch(xssRendered.html, /<img src=x/);
  assert.doesNotMatch(xssRendered.html, /javascript:alert/);
  assert.match(xssRendered.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const noSig = renderBrandedEmail({
    subject: 'No sig',
    headline: 'Hi',
    bodyParagraphs: ['Body'],
    brand: { showCeoSignature: false, whatsappUrl: '' },
  });
  assert.doesNotMatch(noSig.html, /The 0Machine Team/);
  assert.doesNotMatch(noSig.text, /Warm regards,/);
  assert.doesNotMatch(noSig.html, /Contact us via WhatsApp/);
  assert.match(noSig.html, /Sent with love from 0Machine/);
});

test('brand settings save action and loader are wired in API and queue dispatcher', () => {
  const adminEmailRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/route.js'), 'utf8');
  assert.match(adminEmailRoute, /save_brand_settings/);
  assert.match(adminEmailRoute, /email_brand_settings/);
  assert.match(adminEmailRoute, /loadEmailBrandSettings/);

  const flowsLib = fs.readFileSync(path.join(ROOT, 'app/lib/email-flows.js'), 'utf8');
  assert.match(flowsLib, /export async function loadEmailBrandSettings/);
  assert.match(flowsLib, /email_brand_settings/);

  const emailLib = fs.readFileSync(path.join(ROOT, 'app/lib/email.js'), 'utf8');
  assert.match(emailLib, /sendWithProviderFailover/);
  assert.match(emailLib, /RESEND_API_KEY/);

  const vaultLib = fs.readFileSync(path.join(ROOT, 'app/lib/payment-vault.js'), 'utf8');
  assert.match(vaultLib, /sendSubscriptionReceiptEmail\(\{ \.\.\.emailPayload, supabaseAdmin \}\)/);
});

test('parseProviderCredentialsCsv parses AWS Mail Manager 6-column SMTP CSV without picking Base64 columns', () => {
  const mmCsv = [
    'SMTP Endpoint,Port,Username,Username (Base64),Password,Password (Base64)',
    'example.mail-manager-smtp.amazonaws.com,587,inp-dummyuser,ZHVtbXl1c2Vy,dummyPass123,ZHVtbXlQYXNzMTIz',
  ].join('\n');
  const parsed = parseProviderCredentialsCsv(mmCsv, 'aws_ses', 'us-east-1');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.detectedKind, 'smtp');
  assert.equal(parsed.publicConfig.transport, 'smtp');
  assert.equal(parsed.publicConfig.smtpHost, 'example.mail-manager-smtp.amazonaws.com');
  assert.equal(parsed.publicConfig.smtpPort, 587);
  assert.equal(parsed.secrets.smtpUsername, 'inp-dummyuser');
  assert.equal(parsed.secrets.smtpPassword, 'dummyPass123');
});

test('parseContactsCsv handles Shopify exports with marketing flag before Email, First/Last Name, and multiline quoted fields', () => {
  const shopifyCsv = [
    'Customer ID,Accepts Email Marketing,Email Marketing Status,First Name,Last Name,Email,Note',
    '1001,yes,subscribed,Sara,Lopez,Sara.Lopez@Shop.com,"Line 1, Portland\nLine 2"',
    '1002,no,unsubscribed,Omar,Bennani,omar@wood.io,"Wants 3mm birch"',
    '1003,yes,subscribed,Sara,Lopez,sara.lopez@shop.com,"Duplicate"',
  ].join('\n');

  const res = parseContactsCsv(shopifyCsv);
  assert.equal(res.contacts.length, 2);
  assert.equal(res.duplicateCount, 1);
  assert.equal(res.invalidCount, 0);
  assert.deepEqual(res.contacts[0], {
    email: 'sara.lopez@shop.com',
    first_name: 'Sara',
    full_name: 'Sara Lopez',
  });
  assert.deepEqual(res.contacts[1], {
    email: 'omar@wood.io',
    first_name: 'Omar',
    full_name: 'Omar Bennani',
  });
});

test('parseContactsCsv falls back to data-driven column detection for non-English headers', () => {
  const frCsv = [
    'Nom,Adresse,Courriel',
    'Youssef,Casablanca,youssef@atelier.ma',
    'Lina,Rabat,lina@laser.ma',
  ].join('\n');

  const res = parseContactsCsv(frCsv);
  assert.equal(res.contacts.length, 2);
  assert.equal(res.contacts[0].email, 'youssef@atelier.ma');
  assert.equal(res.contacts[1].email, 'lina@laser.ma');
});

test('parseContactsCsv handles UTF-8 BOM and semicolon delimiter', () => {
  const semiCsv = '\uFEFFEmail;First Name;Last Name\n"maker@cooldelo.com";"Anouar";"K"\n"bad-row";"Test";"User"';
  const res = parseContactsCsv(semiCsv);
  assert.equal(res.contacts.length, 1);
  assert.equal(res.invalidCount, 1);
  assert.deepEqual(res.contacts[0], {
    email: 'maker@cooldelo.com',
    first_name: 'Anouar',
    full_name: 'Anouar K',
  });
});

test('sanitizeContactItems validates, clamps, derives names, and deduplicates pre-parsed contacts', () => {
  const longName = 'A'.repeat(150);
  const res = sanitizeContactItems([
    { email: ' TEST@Example.com ', first_name: '', full_name: longName },
    { email: 'test@example.com', first_name: 'Dup', full_name: 'Dup User' },
    { email: 'invalid-email', first_name: 'Bad' },
    { email: 'ali@shop.com', first_name: 'Ali', full_name: '' },
  ]);
  assert.equal(res.contacts.length, 2);
  assert.equal(res.duplicateCount, 1);
  assert.equal(res.invalidCount, 1);
  assert.equal(res.contacts[0].email, 'test@example.com');
  assert.equal(res.contacts[0].first_name.length, 80);
  assert.equal(res.contacts[0].full_name.length, 120);
  assert.deepEqual(res.contacts[1], {
    email: 'ali@shop.com',
    first_name: 'Ali',
    full_name: 'Ali',
  });
});

test('import_contacts route uses chunked lookup (LOOKUP_CHUNK = 100) and sanitizeContactItems', () => {
  const adminEmailRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/route.js'), 'utf8');
  assert.match(adminEmailRoute, /LOOKUP_CHUNK = 100/);
  assert.match(adminEmailRoute, /UPSERT_CHUNK = 250/);
  assert.match(adminEmailRoute, /sanitizeContactItems/);
  assert.match(adminEmailRoute, /if \(selectErr\) throw selectErr/);
});

test('resolveDailyCap splits large lists evenly across days and honors custom caps', () => {
  assert.equal(resolveDailyCap({ totalContacts: 5000, splitDays: 25 }), 200);
  assert.equal(resolveDailyCap({ totalContacts: 4000, splitDays: 25 }), 160);
  assert.equal(resolveDailyCap({ totalContacts: 50, splitDays: 25 }), 2);
  assert.equal(resolveDailyCap({ totalContacts: 5000, splitDays: 0, dailyCap: 350 }), 350);
  assert.equal(resolveDailyCap({ totalContacts: 5000, splitDays: 0, dailyCap: 0 }), 200);
});

test('daily cron and admin API use gentle 25-email batch pacing and splitDays', () => {
  const cronRoute = fs.readFileSync(path.join(ROOT, 'app/api/internal/email-dispatch/route.js'), 'utf8');
  assert.match(cronRoute, /MAX_ROUNDS = 10/);
  assert.match(cronRoute, /batchSize: 25/);
  assert.match(cronRoute, /waveDelayMs: 250/);
  assert.match(cronRoute, /45_000/);

  const adminEmailRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/route.js'), 'utf8');
  assert.match(adminEmailRoute, /splitDays/);
  assert.match(adminEmailRoute, /Number\(body\.batchSize\) \|\| 25/);
  assert.match(adminEmailRoute, /tagCounts/);
  assert.match(adminEmailRoute, /Array\.isArray\(c\.tags\)/);
});

test('normalizeTagName and buildContactImportGroups support editable split groups and single range slices', () => {
  assert.equal(normalizeTagName('Group 1 (Day 1 warm up)'), 'group_1_day_1_warm_up');
  assert.equal(normalizeTagName('   ', 'fallback_tag'), 'fallback_tag');

  const sample = Array.from({ length: 500 }, (_, i) => ({
    email: `maker${i + 1}@example.com`,
    first_name: `Maker${i + 1}`,
    full_name: `Maker ${i + 1}`,
  }));

  const splitRes = buildContactImportGroups(sample, {
    mode: 'split',
    groupPrefix: 'group',
    groupSize: 200,
    masterTag: 'past_buyer',
    customGroupNames: { 0: 'day 1 warm up' },
  });
  assert.equal(splitRes.groups.length, 3);
  assert.equal(splitRes.groups[0].name, 'day_1_warm_up');
  assert.equal(splitRes.groups[0].count, 200);
  assert.equal(splitRes.groups[1].name, 'group_2');
  assert.equal(splitRes.groups[1].count, 200);
  assert.equal(splitRes.groups[2].name, 'group_3');
  assert.equal(splitRes.groups[2].count, 100);
  assert.equal(splitRes.flatContacts.length, 500);
  assert.deepEqual(splitRes.flatContacts[0].tags, ['past_buyer', 'day_1_warm_up']);
  assert.deepEqual(splitRes.flatContacts[250].tags, ['past_buyer', 'group_2']);

  const singleRes = buildContactImportGroups(sample, {
    mode: 'single',
    groupName: 'Group 1 Warmup',
    masterTag: 'past_buyer',
    rangeStart: 1,
    rangeEnd: 200,
  });
  assert.equal(singleRes.groups.length, 1);
  assert.equal(singleRes.groups[0].count, 200);
  assert.equal(singleRes.groups[0].start, 1);
  assert.equal(singleRes.groups[0].end, 200);
  assert.deepEqual(singleRes.flatContacts[0].tags, ['group_1_warmup', 'past_buyer']);

  const sanitized = sanitizeContactItems([
    { email: 'a@example.com', first_name: 'A', tags: ['Day 1 Warm Up', 'PAST_BUYER', 'day_1_warm_up'] },
  ]);
  assert.deepEqual(sanitized.contacts[0].tags, ['day_1_warm_up', 'past_buyer']);
});

test('LEAD_MAGNET_100_FLOW has 4 clean steps that render with unsubscribe links', () => {
  assert.equal(LEAD_MAGNET_100_FLOW.id, 'lead_magnet_100_designs');
  assert.equal(LEAD_MAGNET_100_FLOW.trigger_type, 'manual_enroll');
  assert.equal(LEAD_MAGNET_100_FLOW.steps.length, 4);
  assert.deepEqual(
    LEAD_MAGNET_100_FLOW.steps.map((s) => s.delayHours),
    [0, 48, 120, 192]
  );

  for (const step of LEAD_MAGNET_100_FLOW.steps) {
    assert.doesNotMatch((step.bodyParagraphs || []).join('\n'), /\*\*/);
    const rendered = renderBrandedEmail({
      subject: step.subject,
      previewText: step.previewText,
      badge: step.badge,
      headline: step.headline,
      bodyParagraphs: step.bodyParagraphs,
      ctaLabel: step.ctaLabel,
      ctaUrl: step.ctaUrl,
      firstName: 'Sam',
      toEmail: 'sam@example.com',
    });
    assert.match(rendered.html, /\/api\/email\/unsubscribe/);
    assert.match(rendered.text, /\/api\/email\/unsubscribe/);
  }
});

test('cookie consent normalization and GDPR/lead-magnet wiring checks pass', () => {
  assert.equal(normalizeConsent(null), null);
  const coerced = normalizeConsent({ analytics: 1, marketing: 0 });
  assert.equal(coerced.necessary, true);
  assert.equal(coerced.analytics, true);
  assert.equal(coerced.marketing, false);
  assert.equal(coerced.version, 1);

  const leadRoute = fs.readFileSync(path.join(ROOT, 'app/api/email/lead-magnet/route.js'), 'utf8');
  assert.match(leadRoute, /enrollLeadMagnetContact/);
  assert.match(leadRoute, /website/);
  assert.match(leadRoute, /isRateLimited/);

  const pixelScripts = fs.readFileSync(path.join(ROOT, 'app/components/PixelScripts.js'), 'utf8');
  assert.match(pixelScripts, /google-consent-default/);
  assert.match(pixelScripts, /allowAnalytics/);
  assert.match(pixelScripts, /allowMarketing/);

  const banner = fs.readFileSync(path.join(ROOT, 'app/components/CookieConsentBanner.js'), 'utf8');
  assert.match(banner, /Accept all/);
  assert.match(banner, /Reject non-essential/);
  assert.match(banner, /Customize/);

  const popup = fs.readFileSync(path.join(ROOT, 'app/components/LeadMagnetPopup.js'), 'utf8');
  assert.match(popup, /\/api\/email\/lead-magnet/);
  assert.match(popup, /\/assets\/nanobanana\/free-100-laser-pack\.jpg/);

  const footer = fs.readFileSync(path.join(ROOT, 'app/components/Footer.js'), 'utf8');
  assert.match(footer, /openCookieSettings/);
});

test('provisionLeadMagnetMagicLink creates new accounts, handles existing users, and never leaks tokens', async () => {
  const calls = [];
  const newUserClient = {
    auth: {
      admin: {
        createUser: async (payload) => {
          calls.push({ op: 'createUser', payload });
          return { data: { user: { id: 'usr_new_1' } }, error: null };
        },
        generateLink: async (payload) => {
          calls.push({ op: 'generateLink', payload });
          return {
            data: { properties: { action_link: 'https://auth.example/verify?token=one_time' } },
            error: null,
          };
        },
      },
    },
  };

  const resNew = await provisionLeadMagnetMagicLink(newUserClient, {
    email: 'NewMaker@Example.com',
    firstName: 'Nadia',
  });
  assert.equal(resNew.accountCreated, true);
  assert.equal(resNew.magicLinkUrl, 'https://auth.example/verify?token=one_time');
  assert.equal(calls[0].payload.email_confirm, true);
  assert.equal(calls[1].payload.type, 'magiclink');
  assert.equal(calls[1].payload.options.redirectTo, 'https://app.0machine.com/auth/callback');

  const existingClient = {
    auth: {
      admin: {
        createUser: async () => ({
          data: null,
          error: { message: 'A user with this email address has already been registered' },
        }),
        generateLink: async () => ({
          data: { properties: { action_link: 'https://auth.example/verify?token=existing' } },
          error: null,
        }),
      },
    },
  };

  const resExisting = await provisionLeadMagnetMagicLink(existingClient, {
    email: 'old@example.com',
  });
  assert.equal(resExisting.accountCreated, false);
  assert.equal(resExisting.magicLinkUrl, 'https://auth.example/verify?token=existing');

  const leadRoute = fs.readFileSync(path.join(ROOT, 'app/api/email/lead-magnet/route.js'), 'utf8');
  assert.doesNotMatch(leadRoute, /magicLinkUrl/);
  assert.doesNotMatch(leadRoute, /action_link/);

  const flowsSrc = fs.readFileSync(path.join(ROOT, 'app/lib/email-flows.js'), 'utf8');
  assert.match(flowsSrc, /ctaUrl: 'https:\/\/app\.0machine\.com'/);
  assert.match(flowsSrc, /never persist one-time magicLinkUrl in DB queue/);
});

test('normalizeContactsPagination handles defaults, clamping, empty totals, and 5,030 rows', () => {
  // Default / invalid inputs
  const def = normalizeContactsPagination({ page: 'abc', pageSize: 'invalid' });
  assert.deepEqual(def, {
    page: 1,
    pageSize: 100,
    from: 0,
    to: 99,
    totalCount: null,
    totalPages: 1,
    showingFrom: 0,
    showingTo: 0,
  });

  // Page size bounds [25, 200] and page < 1 clamped
  const minClamped = normalizeContactsPagination({ page: 0, pageSize: 5, totalCount: 500 });
  assert.equal(minClamped.page, 1);
  assert.equal(minClamped.pageSize, 25);
  assert.equal(minClamped.from, 0);
  assert.equal(minClamped.to, 24);
  assert.equal(minClamped.totalPages, 20);
  assert.equal(minClamped.showingFrom, 1);
  assert.equal(minClamped.showingTo, 25);

  const maxClamped = normalizeContactsPagination({ page: 999, pageSize: 1000, totalCount: 500 });
  assert.equal(maxClamped.page, 3);
  assert.equal(maxClamped.pageSize, 200);
  assert.equal(maxClamped.from, 400);
  assert.equal(maxClamped.to, 599);
  assert.equal(maxClamped.totalPages, 3);
  assert.equal(maxClamped.showingFrom, 401);
  assert.equal(maxClamped.showingTo, 500);

  // Empty list
  const empty = normalizeContactsPagination({ page: 4, pageSize: 100, totalCount: 0 });
  assert.deepEqual(empty, {
    page: 1,
    pageSize: 100,
    from: 0,
    to: 99,
    totalCount: 0,
    totalPages: 1,
    showingFrom: 0,
    showingTo: 0,
  });

  // 5,030 contacts across page 1, page 2, and final page 51
  const p1 = normalizeContactsPagination({ page: 1, pageSize: 100, totalCount: 5030 });
  assert.equal(p1.totalPages, 51);
  assert.equal(p1.showingFrom, 1);
  assert.equal(p1.showingTo, 100);
  assert.equal(p1.from, 0);
  assert.equal(p1.to, 99);

  const p2 = normalizeContactsPagination({ page: 2, pageSize: 100, totalCount: 5030 });
  assert.equal(p2.showingFrom, 101);
  assert.equal(p2.showingTo, 200);
  assert.equal(p2.from, 100);
  assert.equal(p2.to, 199);

  const p51 = normalizeContactsPagination({ page: 51, pageSize: 100, totalCount: 5030 });
  assert.equal(p51.showingFrom, 5001);
  assert.equal(p51.showingTo, 5030);
  assert.equal(p51.from, 5000);
  assert.equal(p51.to, 5099);

  // API route exposes contactsOnly fast path & deterministic tie-break ordering
  const routeSrc = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/route.js'), 'utf8');
  assert.match(routeSrc, /contactsOnly/);
  assert.match(routeSrc, /\.order\('id', \{ ascending: false \}\)/);
});

test('email tracking tokens, pixel URL, and click URL protect sensitive auth links', () => {
  const token = createTrackingToken('q_123', '');
  assert.equal(token.length, 24);
  assert.equal(verifyTrackingToken('q_123', token, ''), true);
  assert.equal(verifyTrackingToken('q_123', 'f'.repeat(24), ''), false);
  assert.equal(verifyTrackingToken('q_999', token, ''), false);

  const pixelUrl = buildOpenPixelUrl('q_123', 'https://www.0machine.com');
  assert.match(pixelUrl, /^https:\/\/www\.0machine\.com\/api\/email\/track\/open\?q=q_123&t=[0-9a-f]{24}$/);

  const trackedClick = buildClickTrackUrl('q_123', 'https://www.0machine.com/#pricing', 'https://www.0machine.com');
  assert.match(trackedClick, /^https:\/\/www\.0machine\.com\/api\/email\/track\/click\?q=q_123&u=/);

  const magicUrl = 'https://kfydsuuelaxaffntdjxh.supabase.co/auth/v1/verify?token=abc&type=magiclink&redirect_to=https://app.0machine.com/auth/callback';
  assert.equal(isSensitiveAuthUrl(magicUrl), true);
  assert.equal(buildClickTrackUrl('q_123', magicUrl, 'https://www.0machine.com'), magicUrl);

  const renderedWithTracking = renderBrandedEmail({
    subject: 'Tracked Test',
    headline: 'Hello',
    bodyParagraphs: ['Body'],
    ctaUrl: 'https://www.0machine.com/#pricing',
    toEmail: 'maker@example.com',
    tracking: { queueId: 'q_abc' },
  });
  assert.match(renderedWithTracking.html, /\/api\/email\/track\/open\?q=q_abc/);
  assert.match(renderedWithTracking.html, /\/api\/email\/track\/click\?q=q_abc/);
  assert.doesNotMatch(renderedWithTracking.text, /\/api\/email\/track\/click/);
});

test('computeEmailAnalytics rolls up open/click rates, revenue, and engaged 30d set', () => {
  const nowIso = new Date().toISOString();
  const oldIso = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
  const roll = computeEmailAnalytics([
    {
      status: 'sent',
      source_type: 'flow',
      source_id: 'past_buyers_launch',
      to_email: 'A@Example.com',
      payload: {
        tracking: {
          openedAt: nowIso,
          openCount: 2,
          clickedAt: nowIso,
          clickCount: 1,
          attributedRevenueUsd: 59,
          attributedOrderCount: 1,
        },
      },
    },
    {
      status: 'sent',
      source_type: 'campaign',
      source_id: 'camp_1',
      to_email: 'b@example.com',
      payload: {
        tracking: {
          openedAt: oldIso,
          openCount: 1,
        },
      },
    },
    {
      status: 'sent',
      source_type: 'abandoned_checkout',
      source_id: 'cs_123',
      to_email: 'c@example.com',
      payload: {},
    },
    {
      status: 'pending',
      source_type: 'campaign',
      source_id: 'camp_1',
      to_email: 'd@example.com',
      payload: {},
    },
  ]);

  assert.equal(roll.overall.sent, 3);
  assert.equal(roll.overall.opened, 2);
  assert.equal(roll.overall.clicked, 1);
  assert.equal(roll.overall.attributedRevenueUsd, 59);
  assert.equal(roll.overall.attributedOrders, 1);
  assert.equal(roll.byFlow.past_buyers_launch.openRate, 100);
  assert.equal(roll.byFlow.past_buyers_launch.clickRate, 100);
  assert.equal(roll.byFlow.abandoned_checkout.sent, 1);
  assert.equal(roll.byCampaign.camp_1.opened, 1);
  assert.equal(roll.engagedEmails30d.has('a@example.com'), true);
  assert.equal(roll.engagedEmails30d.has('b@example.com'), false);
  assert.equal(roll.emailedEmails.has('c@example.com'), true);
  assert.equal(roll.emailedEmails.has('d@example.com'), false);
});

test('EMAIL_SEGMENTS, parseAudienceTarget, and contactMatchesSegment cover all 5 smart segments', () => {
  assert.equal(EMAIL_SEGMENTS.length, 5);
  assert.deepEqual(parseAudienceTarget('all'), { kind: 'all', value: 'all' });
  assert.deepEqual(parseAudienceTarget('segment:engaged_30d'), { kind: 'segment', value: 'engaged_30d' });
  assert.deepEqual(parseAudienceTarget('past_buyer'), { kind: 'tag', value: 'past_buyer' });

  const ctx = {
    engagedEmails30d: new Set(['lead@example.com']),
    emailedEmails: new Set(['lead@example.com']),
  };
  const freeLead = { email: 'lead@example.com', status: 'subscribed', tags: ['free_100_designs'] };
  const paidUser = { email: 'paid@example.com', status: 'subscribed', tags: ['free_100_designs', 'paid_customer'] };
  const pastBuyer = { email: 'old@example.com', status: 'subscribed', tags: ['past_buyer'] };
  const unsub = { email: 'off@example.com', status: 'unsubscribed', tags: ['free_100_designs'] };

  assert.equal(contactMatchesSegment(freeLead, 'free_not_paid', ctx), true);
  assert.equal(contactMatchesSegment(paidUser, 'free_not_paid', ctx), false);
  assert.equal(contactMatchesSegment(unsub, 'free_not_paid', ctx), false);
  assert.equal(contactMatchesSegment(pastBuyer, 'past_buyers_not_paid', ctx), true);
  assert.equal(contactMatchesSegment(freeLead, 'engaged_30d', ctx), true);
  assert.equal(contactMatchesSegment(pastBuyer, 'engaged_30d', ctx), false);
  assert.equal(contactMatchesSegment(paidUser, 'paid_customers', ctx), true);
  assert.equal(contactMatchesSegment(pastBuyer, 'never_emailed', ctx), true);
  assert.equal(contactMatchesSegment(freeLead, 'never_emailed', ctx), false);
});

test('attributeEmailRevenue prioritizes click > open > send and deduplicates orderId', async () => {
  const updates = [];
  const rows = [
    { id: 'q_sent', source_type: 'campaign', source_id: 'c1', sent_at: new Date().toISOString(), payload: {} },
    {
      id: 'q_click',
      source_type: 'flow',
      source_id: 'lead_magnet_100_designs',
      sent_at: new Date(Date.now() - 3600_000).toISOString(),
      payload: { tracking: { clickedAt: new Date().toISOString(), clickCount: 1 } },
    },
  ];
  const mockSupabase = {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            gte: () => ({
              order: () => ({
                limit: async () => ({ data: rows, error: null }),
              }),
            }),
          }),
        }),
      }),
      update: (data) => ({
        eq: async (_col, id) => {
          updates.push({ id, data });
          return { error: null };
        },
      }),
    }),
  };

  const first = await attributeEmailRevenue(mockSupabase, {
    email: 'buyer@example.com',
    amountUsd: 149,
    orderId: 'in_101',
  });
  assert.equal(first.attributed, true);
  assert.equal(first.queueId, 'q_click');
  assert.equal(first.basis, 'click');
  assert.equal(updates[0].data.payload.tracking.attributedRevenueUsd, 149);

  // Duplicate order ID is ignored
  rows[1].payload = updates[0].data.payload;
  const dup = await attributeEmailRevenue(mockSupabase, {
    email: 'buyer@example.com',
    amountUsd: 149,
    orderId: 'in_101',
  });
  assert.equal(dup.duplicate, true);
  assert.equal(updates.length, 1);

  // Verify tracking routes & Stripe webhook attribution wiring
  const openRoute = fs.readFileSync(path.join(ROOT, 'app/api/email/track/open/route.js'), 'utf8');
  const clickRoute = fs.readFileSync(path.join(ROOT, 'app/api/email/track/click/route.js'), 'utf8');
  const stripeRoute = fs.readFileSync(path.join(ROOT, 'app/api/webhooks/stripe/route.js'), 'utf8');
  assert.match(openRoute, /TRANSPARENT_GIF_BUFFER/);
  assert.match(clickRoute, /verifyTrackingToken/);
  assert.match(stripeRoute, /attributeEmailRevenue/);
  assert.match(stripeRoute, /amountUsd: subAmountUsd/);
});
