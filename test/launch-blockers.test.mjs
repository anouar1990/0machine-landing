import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildMetaCapiEventPayload,
  sendMetaCapiEvent,
  sendMetaCapiPurchase,
  sha256Normalize,
} from '../app/lib/meta-capi.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Meta CAPI hashes email/userId and builds valid deduplicated Purchase payload', () => {
  const payload = buildMetaCapiEventPayload({
    eventName: 'Purchase',
    eventId: 'purchase_in_123',
    email: '  Customer@Example.COM ',
    userId: 'User-ABC',
    value: 149,
    currency: 'usd',
    eventTime: 1700000000,
    customData: { content_name: 'pro_annual' },
  });

  assert.equal(payload.data.length, 1);
  const evt = payload.data[0];
  assert.equal(evt.event_name, 'Purchase');
  assert.equal(evt.event_id, 'purchase_in_123');
  assert.equal(evt.event_time, 1700000000);
  assert.equal(evt.action_source, 'website');
  assert.deepEqual(evt.user_data.em, [sha256Normalize('customer@example.com')]);
  assert.deepEqual(evt.user_data.external_id, [sha256Normalize('user-abc')]);
  assert.equal(evt.custom_data.value, 149);
  assert.equal(evt.custom_data.currency, 'USD');
  assert.equal(evt.custom_data.content_name, 'pro_annual');
});

test('Meta CAPI safely no-ops when token is missing or value is non-positive', async () => {
  const prev = process.env.META_CAPI_ACCESS_TOKEN;
  delete process.env.META_CAPI_ACCESS_TOKEN;
  try {
    const res1 = await sendMetaCapiEvent({ eventName: 'Purchase', eventId: 'purchase_1' });
    assert.deepEqual(res1, { skipped: true, reason: 'missing_token' });
    process.env.META_CAPI_ACCESS_TOKEN = 'test_token_unused';
    const res2 = await sendMetaCapiPurchase({ eventId: 'purchase_0', value: 0 });
    assert.deepEqual(res2, { skipped: true, reason: 'non_positive_value' });
  } finally {
    if (prev === undefined) delete process.env.META_CAPI_ACCESS_TOKEN;
    else process.env.META_CAPI_ACCESS_TOKEN = prev;
  }
});

test('PixelScripts disables automatic GA4 page_view and guards localhost', () => {
  const src = read('app/components/PixelScripts.js');
  assert.match(src, /send_page_view:\s*false/);
  assert.match(src, /h === 'localhost' \|\| h === '127\.0\.0\.1'/);
  assert.doesNotMatch(src, /window\.gtag\('config',\s*'\$\{GA_ID\}',\s*\{\s*page_path:/);
});

test('Navbar fixes 768-1023px tablet dead zone and forwards attribution on Workspace links', () => {
  const src = read('app/components/Navbar.js');
  assert.match(src, /hidden lg:flex items-center gap-3/);
  assert.match(src, /flex lg:hidden items-center gap-2/);
  assert.match(src, /pt-20 px-5 pb-8 lg:hidden/);
  assert.match(src, /buildAppAttributionUrl\(rawWorkspaceHref\)/);
});

test('LaserAiSection only fires signup_completed when session exists', () => {
  const src = read('app/components/LaserAiSection.js');
  assert.match(src, /if\s*\(data\?\.session\s*&&\s*data\?\.user\?\.id\)/);
  assert.match(src, /signup_completed_\$\{data\.user\.id\}/);
});

test('Terms, Designs catalog, FAQ and Pricing match Decision 1 and remove slop', () => {
  const terms = read('app/terms/page.js');
  assert.doesNotMatch(terms, /3-day free trial/i);
  assert.doesNotMatch(terms, /billed f advance/i);
  assert.doesNotMatch(terms, /\$9 per month/i);
  assert.match(terms, /Commercial Design License/);
  assert.match(terms, /do not include monthly AI generation credits/i);

  const catalog = read('app/content/designsCatalog.js');
  assert.doesNotMatch(catalog, /50,000 searches\/mo/i);
  assert.doesNotMatch(catalog, /Search Goldmine/i);
  assert.doesNotMatch(catalog, /300,000\+/);

  const designsPage = read('app/designs/page.js');
  assert.doesNotMatch(designsPage, /300,000\+/);
  assert.match(designsPage, /twitter:\s*\{[\s\S]*images:\s*\[/);

  const faq = read('app/content/faqItems.js');
  assert.doesNotMatch(faq, /5 trial LaserAI/i);
  assert.doesNotMatch(faq, /1 machine profile/i);
});

test('AI credit recovery cron is scheduled in vercel.json', () => {
  const cfg = JSON.parse(read('vercel.json'));
  assert.ok(Array.isArray(cfg.crons) && cfg.crons.length >= 1);
  assert.ok(cfg.crons.some((c) => c.path === '/api/internal/ai-credit-recovery' && c.schedule));
});

test('Stripe webhook handles refunds, disputes, non-AI mode=payment, CAPI, and hides err.message', () => {
  const src = read('app/api/webhooks/stripe/route.js');
  assert.match(src, /else if \(session\.metadata\?\.type === 'ai_recharge'\)/);
  assert.doesNotMatch(src, /session\.metadata\?\.type === 'ai_recharge' \|\| session\.mode === 'payment'/);
  assert.match(src, /case 'charge\.refunded':/);
  assert.match(src, /case 'charge\.dispute\.created':/);
  assert.match(src, /sendMetaCapiPurchase\(/);
  assert.doesNotMatch(src, /return NextResponse\.json\(\{\s*error:\s*err\.message/);
});

test('Non-Stripe webhooks enforce USD currency, positive paid amounts, and prod fail-closed checks', () => {
  const razorpay = read('app/api/webhooks/razorpay/route.js');
  assert.match(razorpay, /currency !== 'USD'/);
  assert.doesNotMatch(razorpay, /\|\|\s*parsedOrder\.expectedUsd/);

  const nowp = read('app/api/webhooks/nowpayments/route.js');
  assert.match(nowp, /priceCurrency !== 'usd'/);
  assert.doesNotMatch(nowp, /\|\|\s*parsedOrder\.expectedUsd/);

  const paypal = read('app/api/webhooks/paypal/route.js');
  assert.match(paypal, /!creds\.webhookId && process\.env\.NODE_ENV === 'production'/);

  const capture = read('app/api/webhooks/paypal/capture/route.js');
  assert.match(capture, /parsed\.protocol === 'https:'/);
});

test('photo-to-laser sanitizes SVG; verify-session hides userId and err.message; admin checks confirmed email', () => {
  const photo = read('app/api/photo-to-laser/route.js');
  assert.match(photo, /sanitizeLaserSvg\(attempt\.svg/);

  const verify = read('app/api/verify-session/route.js');
  const jsonRespMatch = verify.match(/isPro:\s*true[\s\S]{0,400}message:/);
  assert.ok(jsonRespMatch, 'expected verify-session success payload');
  assert.doesNotMatch(jsonRespMatch[0], /userId/);
  assert.doesNotMatch(verify, /error:\s*err\.message/);
  assert.match(verify, /sendMetaCapiPurchase\(/);

  const admin = read('app/api/admin/console/route.js');
  const adminRoles = fs.readFileSync(path.join(ROOT, 'app/lib/admin-roles.js'), 'utf8');
  assert.match(admin, /requireAdminAccess/);
  assert.match(adminRoles, /Boolean\(user\.email_confirmed_at\)/);
  assert.match(adminRoles, /isOwnerEmail\(email\)/);
  assert.doesNotMatch(admin, /error:\s*err\.message/);

  const recovery = read('app/api/internal/ai-credit-recovery/route.js');
  assert.match(recovery, /user\.app_metadata\?\.is_admin === true/);
  assert.match(recovery, /Boolean\(user\.email_confirmed_at\) && ADMIN_EMAILS\.has/);
  assert.doesNotMatch(recovery, /error:\s*err\.message/);
});

test('Account deletion route requires Bearer JWT, cancels Stripe fail-closed, and deletes auth user', () => {
  const src = read('app/api/account/delete/route.js');
  assert.match(src, /extractBearerToken\(req\)/);
  assert.match(src, /stripe\.subscriptions\.cancel/);
  assert.match(src, /account was not deleted/i);
  assert.match(src, /auth\.admin\.deleteUser\(userId\)/);
});

test('Starter Annual pricing is consistently $59/yr ($4.92/mo) across landing, JSON-LD, Terms, vault, and Stripe receipt', () => {
  const pricing = read('app/components/Pricing.js');
  assert.match(pricing, /\$4\.92/);
  assert.match(pricing, /\$59\/yr/);
  assert.doesNotMatch(pricing, /\$6\.58/);
  assert.doesNotMatch(pricing, /\$79/);

  const homePage = read('app/page.js');
  assert.match(homePage, /name:\s*"Starter \(Annual\)"[\s\S]{0,180}price:\s*"59\.00"/);
  assert.doesNotMatch(homePage, /price:\s*"79\.00"/);

  const terms = read('app/terms/page.js');
  assert.match(terms, /\$59\/year/);
  assert.doesNotMatch(terms, /\$79\/year/);

  const vault = read('app/lib/payment-vault.js');
  assert.match(vault, /starter_annual:\s*\{[\s\S]{0,120}amountUsd:\s*59,\s*amountCents:\s*5900/);
  assert.doesNotMatch(vault, /\$79\/yr/);

  const stripeWebhook = read('app/api/webhooks/stripe/route.js');
  assert.match(stripeWebhook, /'\$59\.00'/);
  assert.doesNotMatch(stripeWebhook, /'\$79\.00'/);

  const lang = read('app/context/LanguageContext.js');
  assert.match(lang, /\$59\/yr/);
  assert.doesNotMatch(lang, /\$79\/yr/);
  assert.doesNotMatch(lang, /79 \$\/an/);
  assert.doesNotMatch(lang, /\$79\/año/);
});

test('Meta Pixel / Dataset ID is updated to 1429957431108439 with zero old ID references', () => {
  for (const rel of [
    'app/components/PixelScripts.js',
    'app/lib/meta-capi.js',
    'app/lib/analytics.js',
  ]) {
    const src = read(rel);
    assert.match(src, /1429957431108439/, `${rel} must use new Pixel ID`);
    assert.doesNotMatch(src, /517991158551582/, `${rel} must not contain old Pixel ID`);
  }
});
