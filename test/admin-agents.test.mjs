import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  BLOG_COVER_IMAGES,
  INTERNAL_TOOL_LINKS,
  parseAgentJson,
  resolveSafeCoverImage,
  sanitizeAgentMessages,
  sanitizeBlogHtml,
  sanitizeBlogSlug,
  validateBlogAgentAction,
  validateEmailAgentAction,
} from '../app/lib/admin-agents.js';
import {
  isAutoBlogDue,
  normalizeAutoBlogConfig,
} from '../app/lib/auto-blog.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('parseAgentJson parses plain JSON, fenced JSON, and wrapped prose', () => {
  assert.deepEqual(parseAgentJson('{"reply":"ok","action":null}'), { reply: 'ok', action: null });
  assert.deepEqual(parseAgentJson('```json\n{"reply":"hi","action":null}\n```'), {
    reply: 'hi',
    action: null,
  });
  assert.deepEqual(parseAgentJson('Sure! {"reply":"done","action":null} Thanks'), {
    reply: 'done',
    action: null,
  });
  assert.throws(() => parseAgentJson('not json at all'));
});

test('sanitizeBlogHtml strips XSS tags/handlers and preserves clean semantic SEO HTML', () => {
  const dirty = `
    <h2>Kerf Calibration</h2>
    <script>alert('xss')</script>
    <p onclick="evil()">Use the <a href="/tools/test-matrix" onmouseover="steal()">Test Matrix</a> or <a href="javascript:alert(1)">bad link</a>.</p>
    <iframe src="https://evil.example"></iframe>
    <img src="x" onerror="alert(1)" />
    <ul><li><strong>Speed:</strong> 12 mm/s</li></ul>
  `;
  const clean = sanitizeBlogHtml(dirty);
  assert.match(clean, /<h2>Kerf Calibration<\/h2>/);
  assert.match(clean, /<a href="\/tools\/test-matrix">Test Matrix<\/a>/);
  assert.match(clean, /<li><strong>Speed:<\/strong> 12 mm\/s<\/li>/);
  assert.doesNotMatch(clean, /<script/i);
  assert.doesNotMatch(clean, /<iframe/i);
  assert.doesNotMatch(clean, /onerror/i);
  assert.doesNotMatch(clean, /onclick/i);
  assert.doesNotMatch(clean, /onmouseover/i);
  assert.doesNotMatch(clean, /javascript:/i);
});

test('sanitizeBlogSlug and resolveSafeCoverImage enforce safe values', () => {
  assert.equal(sanitizeBlogSlug('LightBurn Kerf Guide (2026)!!'), 'lightburn-kerf-guide-2026');
  assert.equal(resolveSafeCoverImage('/assets/nanobanana/smart-nesting-sheet.webp'), '/assets/nanobanana/smart-nesting-sheet.webp');
  assert.equal(resolveSafeCoverImage('https://evil.example/x.jpg'), BLOG_COVER_IMAGES[0].path);
  assert.ok(INTERNAL_TOOL_LINKS.some((l) => l.href === '/tools/box-generator'));
  assert.ok(INTERNAL_TOOL_LINKS.some((l) => l.href === '/tools/nesting'));
});

test('validateEmailAgentAction allowlists exact 4 actions and clamps caps/markdown', () => {
  assert.equal(validateEmailAgentAction({ type: 'drop_database' }), null);

  const camp = validateEmailAgentAction({
    type: 'create_and_queue_campaign',
    name: '**Weekend** Promo',
    targetTag: 'segment:free_not_paid',
    subject: '20% off 0Machine Pro',
    previewText: 'Valid through Sunday',
    badge: 'VIP',
    headline: 'Save 20% this weekend',
    bodyParagraphs: ['Hi **Maker**,', 'Try unlimited nesting now.'],
    ctaLabel: 'See Plans →',
    ctaUrl: 'javascript:alert(1)',
    dailyCap: 999999,
    smartSendHours: 24,
  });
  assert.equal(camp.type, 'create_and_queue_campaign');
  assert.equal(camp.name, 'Weekend Promo');
  assert.equal(camp.bodyParagraphs[0], 'Hi Maker,');
  assert.equal(camp.dailyCap, 50000);
  assert.equal(camp.ctaUrl, 'https://www.0machine.com/#pricing');

  const enroll = validateEmailAgentAction({
    type: 'enroll_flow',
    flowId: 'past_buyers_launch',
    tag: 'segment:past_buyers_not_paid',
    dailyCap: 200,
    splitDays: 25,
    exitOnPaid: true,
    smartSendHours: 24,
  });
  assert.equal(enroll.exitOnPaid, true);
  assert.equal(enroll.splitDays, 25);

  const stepEdit = validateEmailAgentAction({
    type: 'update_flow_step',
    flowId: 'past_buyers_launch',
    stepIndex: 1,
    patch: { subject: 'Better Subject Line' },
  });
  assert.equal(stepEdit.stepIndex, 1);
  assert.equal(stepEdit.patch.subject, 'Better Subject Line');

  const testMail = validateEmailAgentAction({
    type: 'send_test_email',
    draft: { subject: 'Test', bodyParagraphs: ['Hello'] },
  });
  assert.equal(testMail.type, 'send_test_email');
});

test('validateBlogAgentAction validates publish, update, and fill_blog_form safely', () => {
  assert.equal(validateBlogAgentAction({ type: 'delete_all' }), null);
  assert.equal(validateBlogAgentAction({ type: 'update_blog', title: 'No ID', content: '<p>x</p>' }), null);

  const pub = validateBlogAgentAction({
    type: 'publish_blog',
    title: 'Laser Kerf Guide',
    slug: 'Laser Kerf Guide!',
    excerpt: 'Measure kerf accurately.',
    content: '<h2>Step 1</h2><script>bad()</script><p>Cut a slot.</p>',
    cover_image: '/assets/nanobanana/parametric-3d-cad.webp',
  });
  assert.equal(pub.slug, 'laser-kerf-guide');
  assert.doesNotMatch(pub.content, /<script/);
  assert.equal(pub.cover_image, '/assets/nanobanana/parametric-3d-cad.webp');

  const upd = validateBlogAgentAction({
    type: 'update_blog',
    id: 'blog-uuid-1',
    title: 'Updated Guide',
    slug: 'updated-guide',
    content: '<p>Updated body.</p>',
  });
  assert.equal(upd.id, 'blog-uuid-1');

  const msgs = sanitizeAgentMessages([
    { role: 'system', content: 'hack' },
    { role: 'user', content: 'hello' },
    { role: 'assistant', content: 'hi' },
  ]);
  assert.equal(msgs.length, 2);
});

test('admin agent routes enforce RBAC and wire update_flow_step + update_blog actions', () => {
  const emailAgent = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/agent/route.js'), 'utf8');
  const blogAgent = fs.readFileSync(path.join(ROOT, 'app/api/admin/blogs/agent/route.js'), 'utf8');
  const emailRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/route.js'), 'utf8');
  const consoleRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/console/route.js'), 'utf8');

  assert.match(emailAgent, /requireAdminAccess\(req, \{ requireFullAdmin: true \}\)/);
  assert.match(blogAgent, /requireAdminAccess\(req, \{ requiredTab: 'blogs' \}\)/);
  assert.match(emailRoute, /action === 'update_flow_step'/);
  assert.match(consoleRoute, /action === 'update_blog'/);
  assert.match(consoleRoute, /sanitizeBlogHtml/);
});

test('normalizeAutoBlogConfig and isAutoBlogDue enforce cadence, jitter, and retry rules', () => {
  const cfg = normalizeAutoBlogConfig({
    enabled: true,
    cadenceDays: 99,
    focusTopic: 'LightBurn kerf calibration',
    notifyBark: false,
  });
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.cadenceDays, 14);
  assert.equal(cfg.notifyBark, false);

  const disabled = isAutoBlogDue({ config: { enabled: false, cadenceDays: 3 } });
  assert.equal(disabled.due, false);
  assert.equal(disabled.reason, 'disabled');

  const noPosts = isAutoBlogDue({ config: { enabled: true, cadenceDays: 3 }, latestPublishedAt: null });
  assert.equal(noPosts.due, true);
  assert.equal(noPosts.reason, 'no_recent_post');

  const now = Date.parse('2026-12-29T14:00:00.000Z');
  const waiting = isAutoBlogDue({
    config: { enabled: true, cadenceDays: 3 },
    latestPublishedAt: '2026-12-28T14:00:00.000Z',
    nowMs: now,
  });
  assert.equal(waiting.due, false);
  assert.equal(waiting.reason, 'waiting_cadence');

  // Within 1h cron jitter tolerance -> still fires cleanly
  const elapsedWithJitter = isAutoBlogDue({
    config: { enabled: true, cadenceDays: 3 },
    latestPublishedAt: '2026-12-26T14:30:00.000Z',
    nowMs: now,
  });
  assert.equal(elapsedWithJitter.due, true);
  assert.equal(elapsedWithJitter.reason, 'cadence_elapsed');

  // Failed run (lastRunAt recent, lastSlug null) does NOT block retry
  const failedRetry = isAutoBlogDue({
    config: { enabled: true, cadenceDays: 3, lastRunAt: '2026-12-29T13:00:00.000Z', lastSlug: null },
    latestPublishedAt: '2026-12-20T14:00:00.000Z',
    nowMs: now,
  });
  assert.equal(failedRetry.due, true);

  // Verify daily cron & blog agent routes wire auto-blog without adding extra Vercel crons
  const cronRoute = fs.readFileSync(path.join(ROOT, 'app/api/internal/email-dispatch/route.js'), 'utf8');
  const blogAgent = fs.readFileSync(path.join(ROOT, 'app/api/admin/blogs/agent/route.js'), 'utf8');
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.match(cronRoute, /runAutoBlogOnce/);
  assert.match(blogAgent, /save_autopilot/);
  assert.match(blogAgent, /run_autopilot_now/);
  assert.equal(vercelCfg.crons.length, 2);
});

test('AdminAgentDrawer prevents mobile zoom, tracks visualViewport, and keeps send button anchored', () => {
  const drawer = fs.readFileSync(path.join(ROOT, 'app/admin/AdminAgentDrawer.js'), 'utf8');
  assert.match(drawer, /text-\[16px\]/);
  assert.match(drawer, /min-w-0/);
  assert.match(drawer, /visualViewport/);
  assert.match(drawer, /100dvh/);
  assert.match(drawer, /safe-area-inset-top/);
  assert.match(drawer, /safe-area-inset-bottom/);
  assert.match(drawer, /break-words/);
  assert.match(drawer, /aria-label="Send message"[\s\S]*?shrink-0/);
});
