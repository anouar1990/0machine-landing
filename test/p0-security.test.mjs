import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  STRIPE_PRICES,
  extractBearerToken,
  resolveCanonicalAiPack,
  resolveCanonicalStripePrice,
  resolveSafeCheckoutOrigin,
} from '../app/lib/checkout-security.js';
import {
  canAccessDesignDownload,
  hasPaidVaultEntitlement,
  isFreeSampleDesignRow,
  isVerifiedVaultAdmin,
  parseDesignFileTargets,
} from '../app/lib/design-access.js';
import { sanitizeLaserSvg } from '../app/lib/svg-sanitizer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('P0-01: extractBearerToken extracts valid tokens and rejects malformed headers', () => {
  const mkReq = (val) => ({ headers: { get: (k) => (k.toLowerCase() === 'authorization' ? val : null) } });
  assert.equal(extractBearerToken(mkReq('Bearer abc.def.ghi')), 'abc.def.ghi');
  assert.equal(extractBearerToken(mkReq('Bearer   ')), null);
  assert.equal(extractBearerToken(mkReq('Basic xyz')), null);
  assert.equal(extractBearerToken(mkReq(null)), null);
});

test('P0-01: resolveCanonicalStripePrice enforces strict Price ID allowlist', () => {
  const okPro = resolveCanonicalStripePrice({ plan: 'pro', cycle: 'monthly' });
  assert.equal(okPro.ok, true);
  assert.equal(okPro.priceId, STRIPE_PRICES.PRO_MONTHLY);

  // Ignores mismatched plan claim when canonical Starter Price ID is passed
  const starterById = resolveCanonicalStripePrice({
    plan: 'pro',
    cycle: 'annual',
    requestedPriceId: STRIPE_PRICES.STARTER_MONTHLY,
  });
  assert.equal(starterById.ok, true);
  assert.equal(starterById.plan, 'starter');
  assert.equal(starterById.cycle, 'monthly');

  // Rejects arbitrary/injected Price IDs
  const bad = resolveCanonicalStripePrice({
    plan: 'pro',
    cycle: 'monthly',
    requestedPriceId: 'price_attacker_custom_1usd',
  });
  assert.equal(bad.ok, false);
});

test('P0-01: resolveSafeCheckoutOrigin blocks open redirects and untrusted origins', () => {
  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    assert.equal(resolveSafeCheckoutOrigin('https://www.0machine.com'), 'https://www.0machine.com');
    assert.equal(resolveSafeCheckoutOrigin('https://app.0machine.com'), 'https://app.0machine.com');
    assert.equal(resolveSafeCheckoutOrigin('https://evil.attacker.com'), 'https://app.0machine.com');
    assert.equal(resolveSafeCheckoutOrigin('http://localhost:8088'), 'https://app.0machine.com');
    assert.equal(resolveSafeCheckoutOrigin('javascript:alert(1)'), 'https://app.0machine.com');

    process.env.NODE_ENV = 'development';
    assert.equal(resolveSafeCheckoutOrigin('http://localhost:8088'), 'http://localhost:8088');
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test('P0-01: checkout-session route authenticates via JWT and ignores body userId/userEmail', () => {
  const routeSrc = fs.readFileSync(path.join(rootDir, 'app/api/checkout-session/route.js'), 'utf8');
  assert.match(routeSrc, /extractBearerToken\(req\)/);
  assert.match(routeSrc, /supabaseAdmin\.auth\.getUser\(token\)/);
  assert.match(routeSrc, /verifiedUserId\s*=\s*authData\.user\.id/);
  assert.match(routeSrc, /resolveSafeCheckoutOrigin\(redirectOrigin\)/);
  assert.match(routeSrc, /resolveCanonicalStripePrice/);
  assert.match(routeSrc, /resolveCanonicalAiPack/);
  assert.doesNotMatch(routeSrc, /client_reference_id:\s*userId/);
  assert.doesNotMatch(routeSrc, /headers:\s*corsHeaders/);
});

test('P0-01: resolveCanonicalAiPack rejects invalid or missing packageId instead of defaulting to pack_100', () => {
  const packs = {
    pack_100: { id: 'pack_100', credits: 100, amountUsd: 5 },
    pack_300: { id: 'pack_300', credits: 300, amountUsd: 12 },
  };
  assert.equal(resolveCanonicalAiPack('pack_300', packs).ok, true);
  assert.equal(resolveCanonicalAiPack('pack_300', packs).pack.credits, 300);
  assert.equal(resolveCanonicalAiPack('pack_evil', packs).ok, false);
  assert.equal(resolveCanonicalAiPack('', packs).ok, false);
  assert.equal(resolveCanonicalAiPack(null, packs).ok, false);
});

test('P0-02: Design Vault authorization denies Free & Trial users on paid packs while allowing Free samples & active paid users', () => {
  const paidDesign = { id: '1', title: 'Paid Mandala', tags: ['mandala'] };
  const freeSample = { id: '2', title: 'Free Sample', tags: ['free', 'sample'] };
  const futureDate = new Date(Date.now() + 86400000).toISOString();
  const pastDate = new Date(Date.now() - 86400000).toISOString();

  const freeUser = { id: 'u1', email: 'maker@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' };
  assert.equal(isFreeSampleDesignRow(freeSample), true);
  assert.equal(isFreeSampleDesignRow(paidDesign), false);

  assert.equal(
    canAccessDesignDownload({ design: paidDesign, userSettings: { plan: 'free', subscription_status: 'free' }, user: freeUser }).allowed,
    false
  );
  assert.equal(
    canAccessDesignDownload({ design: paidDesign, userSettings: { plan: 'pro', subscription_status: 'trialing', current_period_end: futureDate }, user: freeUser }).allowed,
    false
  );
  assert.equal(
    canAccessDesignDownload({ design: paidDesign, userSettings: { plan: 'pro', subscription_status: 'active', current_period_end: pastDate }, user: freeUser }).allowed,
    false
  );
  assert.equal(
    canAccessDesignDownload({ design: freeSample, userSettings: { plan: 'free', subscription_status: 'free' }, user: freeUser }).allowed,
    true
  );
  assert.equal(
    hasPaidVaultEntitlement({ plan: 'starter', subscription_status: 'active', current_period_end: futureDate }),
    true
  );
  assert.equal(
    canAccessDesignDownload({ design: paidDesign, userSettings: { plan: 'pro', subscription_status: 'active', current_period_end: futureDate }, user: freeUser }).allowed,
    true
  );

  // Unconfirmed email claiming admin email is denied unless app_metadata.is_admin === true
  assert.equal(isVerifiedVaultAdmin({ id: 'a1', email: 'admin@0machine.com', email_confirmed_at: null }), false);
  assert.equal(isVerifiedVaultAdmin({ id: 'a2', email: 'user@x.com', app_metadata: { is_admin: true } }), true);

  const multi = parseDesignFileTargets(JSON.stringify({ drive: 'https://drive.google.com/file/d/123', mega: 'https://mega.nz/abc' }));
  assert.equal(multi.length, 2);
  assert.equal(multi[0].provider, 'drive');
  assert.equal(multi[1].provider, 'mega');

  const downloadRouteSrc = fs.readFileSync(path.join(rootDir, 'app/api/design-download/route.js'), 'utf8');
  assert.match(downloadRouteSrc, /recordOnly/);
  assert.match(downloadRouteSrc, /if\s*\(\s*resolvedLinks\.length\s*===\s*1\s*\)/);
  assert.match(downloadRouteSrc, /downloadLogged/);
});

test('P0-04: sanitizeLaserSvg strips scripts, event handlers, foreignObject, and unsafe URIs while keeping vector geometry', () => {
  const malicious = `<!DOCTYPE svg><svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)" viewBox="0 0 100 100">
    <script>alert('xss')</script>
    <foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><img src=x onerror=alert(2)></body></foreignObject>
    <style>@import url(https://evil.com/x.css);</style>
    <style>.bad { background: \\75rl(https://evil.com/track.png); }</style>
    <style>.cut { stroke: #FF0000; fill: none; }</style>
    <defs><clipPath id="clip1"><rect x="0" y="0" width="50" height="50" /></clipPath></defs>
    <use xlink:href="https://evil.com/sprite.svg#a" />
    <use href="#clip1" />
    <feImage href="https://evil.com/pixel.png" />
    <image href="https://evil.com/img.png" />
    <animate attributeName="href" to="javascript:alert(9)" />
    <set attributeName="onbegin" to="alert(10)" />
    <g id="CUT_C00"><path d="M0 0 L10 10 Z" stroke="#FF0000" onclick="alert(3)" onmouseover=alert(11) /></g>
    <a href="javascript:alert(4)"><rect x="1" y="1" width="10" height="10" /></a>
    <a href=javascript:alert(5)><circle cx="5" cy="5" r="2" /></a>
    <a href="&#106;avascript:alert(6)"><rect x="2" y="2" width="4" height="4" /></a>
    <a href="&#x6a;avascript:alert(7)"><rect x="3" y="3" width="4" height="4" /></a>
    <a href="java&#x09;script:alert(8)"><rect x="4" y="4" width="4" height="4" /></a>
    <a href="data:image/svg+xml;base64,PHN2Zy8+"><rect x="5" y="5" width="4" height="4" /></a>
    <a href="vbscript:msgbox(12)"><rect x="6" y="6" width="4" height="4" /></a>
  </svg>`;

  const safe = sanitizeLaserSvg(malicious);
  assert.doesNotMatch(safe, /<script/i);
  assert.doesNotMatch(safe, /<foreignObject/i);
  assert.doesNotMatch(safe, /<feImage/i);
  assert.doesNotMatch(safe, /<image/i);
  assert.doesNotMatch(safe, /<animate/i);
  assert.doesNotMatch(safe, /<set\b/i);
  assert.doesNotMatch(safe, /<a\b/i);
  assert.doesNotMatch(safe, /on(?:load|click|error|mouseover|begin)\s*=/i);
  assert.doesNotMatch(safe, /javascript:/i);
  assert.doesNotMatch(safe, /vbscript:/i);
  assert.doesNotMatch(safe, /data:image\/svg\+xml/i);
  assert.doesNotMatch(safe, /@import/i);
  assert.doesNotMatch(safe, /evil\.com/i);
  assert.doesNotMatch(safe, /\\75rl/i);
  assert.match(safe, /<g id="CUT_C00">/);
  assert.match(safe, /<path d="M0 0 L10 10 Z" stroke="#FF0000" \/>/);
  assert.match(safe, /<clipPath id="clip1">/);
  assert.match(safe, /<use href="#clip1" \/>/);
  assert.match(safe, /<style>\.cut \{ stroke: #FF0000; fill: none; \}<\/style>/);

  const genRouteSrc = fs.readFileSync(path.join(rootDir, 'app/api/generate-svg/route.js'), 'utf8');
  const sectionSrc = fs.readFileSync(path.join(rootDir, 'app/components/LaserAiSection.js'), 'utf8');
  assert.match(genRouteSrc, /sanitizeLaserSvg/);
  assert.match(sectionSrc, /sanitizeLaserSvg\(currentSvg\)/);
});
