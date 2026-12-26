import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RECRAFT_MODEL,
  RECRAFT_COST_PER_IMAGE_USD,
  ALERT_COOLDOWN_MS,
  evaluateRecraftStatus,
  shouldSendLowBalanceAlert,
} from '../app/lib/recraft-monitor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

test('evaluateRecraftStatus classifies healthy, low, critical, and empty accurately', () => {
  assert.equal(RECRAFT_MODEL, 'recraftv4_1_flash_v2');
  assert.equal(RECRAFT_COST_PER_IMAGE_USD, 0.007);

  const healthy = evaluateRecraftStatus(10000);
  assert.equal(healthy.status, 'healthy');
  assert.equal(healthy.needsRecharge, false);
  assert.equal(healthy.balanceUsd, 10);
  assert.equal(healthy.estimatedImagesRemaining, 1428);

  const low = evaluateRecraftStatus(2000);
  assert.equal(low.status, 'low');
  assert.equal(low.needsRecharge, true);
  assert.equal(low.balanceUsd, 2);
  assert.equal(low.estimatedImagesRemaining, 285);

  const critical = evaluateRecraftStatus(500);
  assert.equal(critical.status, 'critical');
  assert.equal(critical.needsRecharge, true);
  assert.equal(critical.balanceUsd, 0.5);
  assert.equal(critical.estimatedImagesRemaining, 71);

  const empty = evaluateRecraftStatus(0);
  assert.equal(empty.status, 'empty');
  assert.equal(empty.needsRecharge, true);
  assert.equal(empty.balanceUsd, 0);
  assert.equal(empty.estimatedImagesRemaining, 0);
});

test('shouldSendLowBalanceAlert enforces cooldown and severity escalation', () => {
  const now = 1_700_000_000_000;

  assert.equal(shouldSendLowBalanceAlert({ status: 'healthy', nowMs: now }), false);
  assert.equal(shouldSendLowBalanceAlert({ status: 'healthy', nowMs: now, force: true }), true);
  assert.equal(shouldSendLowBalanceAlert({ status: 'low', lastAlert: null, nowMs: now }), true);

  // Same severity within 12h cooldown -> suppressed
  assert.equal(
    shouldSendLowBalanceAlert({
      status: 'low',
      lastAlert: { status: 'low', sentAtMs: now - 60 * 60 * 1000 },
      nowMs: now,
    }),
    false
  );

  // Same severity after 12h cooldown -> sends again
  assert.equal(
    shouldSendLowBalanceAlert({
      status: 'low',
      lastAlert: { status: 'low', sentAtMs: now - ALERT_COOLDOWN_MS - 1000 },
      nowMs: now,
    }),
    true
  );

  // Escalation low -> critical inside cooldown -> sends immediately
  assert.equal(
    shouldSendLowBalanceAlert({
      status: 'critical',
      lastAlert: { status: 'low', sentAtMs: now - 10 * 60 * 1000 },
      nowMs: now,
    }),
    true
  );

  // Escalation critical -> empty inside cooldown -> sends immediately
  assert.equal(
    shouldSendLowBalanceAlert({
      status: 'empty',
      lastAlert: { status: 'critical', sentAtMs: now - 5 * 60 * 1000 },
      nowMs: now,
    }),
    true
  );
});

test('Recraft monitor and alert hooks are wired across API, cron, and Admin Console', () => {
  const consoleSrc = fs.readFileSync(path.join(rootDir, 'app/api/admin/console/route.js'), 'utf8');
  const genSrc = fs.readFileSync(path.join(rootDir, 'app/api/generate-svg/route.js'), 'utf8');
  const cronSrc = fs.readFileSync(
    path.join(rootDir, 'app/api/internal/ai-credit-recovery/route.js'),
    'utf8'
  );
  const adminSrc = fs.readFileSync(path.join(rootDir, 'app/admin/page.js'), 'utf8');
  const monitorSrc = fs.readFileSync(path.join(rootDir, 'app/lib/recraft-monitor.js'), 'utf8');

  assert.match(consoleSrc, /getFullRecraftMonitorSnapshot/);
  assert.match(consoleSrc, /section === 'recraft_usage'/);
  assert.match(consoleSrc, /action === 'test_recraft_alert'/);
  assert.match(consoleSrc, /recraftStatus/);

  assert.match(genSrc, /checkRecraftBalanceAfterGeneration/);
  assert.match(cronSrc, /maybeSendRecraftLowBalanceAlert/);

  assert.match(adminSrc, /Recraft V4\.1 Flash V2 — Live API Usage/);
  assert.match(adminSrc, /handleRefreshRecraftUsage/);
  assert.match(adminSrc, /handleSendTestRecraftAlert/);
  assert.match(adminSrc, /0\.007/);
  assert.doesNotMatch(adminSrc, /totalUsed \* 0\.02/);

  // Ensure monitor never logs raw API key
  assert.doesNotMatch(monitorSrc, /console\.log\([^)]*apiKey/i);
  assert.doesNotMatch(monitorSrc, /console\.error\([^)]*apiKey/i);
});
