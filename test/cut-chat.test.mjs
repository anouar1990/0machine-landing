import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const ROUTE_PATH = path.join(ROOT, 'app/api/cut-chat/route.js');

test('cut-chat route exports OPTIONS and POST with strict CORS allowlist', () => {
  const src = fs.readFileSync(ROUTE_PATH, 'utf8');
  assert.match(src, /export async function OPTIONS\(req\)/);
  assert.match(src, /export async function POST\(req\)/);
  assert.match(src, /'https:\/\/app\.0machine\.com'/);
  assert.match(src, /'https:\/\/www\.0machine\.com'/);
  assert.match(src, /'https:\/\/0machine\.com'/);
  assert.match(src, /parsed\.hostname === 'localhost' \|\| parsed\.hostname === '127\.0\.0\.1'/);
  assert.match(src, /status:\s*204/);
});

test('cut-chat route enforces Bearer JWT auth returning 401 when missing or invalid', () => {
  const src = fs.readFileSync(ROUTE_PATH, 'utf8');
  assert.match(src, /extractBearerToken\(req\)/);
  assert.match(src, /if \(!token\)[\s\S]*?status:\s*401/);
  assert.match(src, /supabaseAdmin\.auth\.getUser\(token\)/);
  assert.match(src, /if \(authErr \|\| !authData\?\.user\)[\s\S]*?status:\s*401/);
});

test('CUT_SYSTEM_PROMPT encodes Cut persona, strict domain scope, PVC safety, and multilingual support', () => {
  const src = fs.readFileSync(ROUTE_PATH, 'utf8');
  assert.match(src, /Cut the Beaver/);
  assert.match(src, /Plan it\. Cut it\. Profit\./);
  assert.match(src, /PVC/);
  assert.match(src, /Moroccan Darija/);
  assert.match(src, /GROQ_API_URL = 'https:\/\/api\.groq\.com\/openai\/v1\/chat\/completions'/);
  assert.match(src, /PRIMARY_GROQ_MODEL = 'qwen\/qwen3\.8-27b'/);
  assert.match(src, /FALLBACK_GROQ_MODEL = 'openai\/gpt-oss-20b'/);
});

test('cut-chat route wires Groq 429/502/503 fallback, timeout, validation, and per-user rate limiting', () => {
  const src = fs.readFileSync(ROUTE_PATH, 'utf8');
  assert.match(src, /GROQ_API_KEY/);
  assert.match(src, /FALLBACK_GROQ_MODEL/);
  assert.match(src, /result\.status === 429 \|\| result\.status === 502 \|\| result\.status === 503/);
  assert.match(src, /checkRateLimit\(userId\)/);
  assert.match(src, /RATE_LIMIT_PER_MIN = 20/);
  assert.match(src, /RATE_LIMIT_PER_HOUR = 60/);
  assert.match(src, /AbortController/);
  assert.match(src, /MAX_MESSAGE_CHARS = 4000/);
  assert.match(src, /sanitizeHistory/);
});

test('CUT_SYSTEM_PROMPT includes DIY scope and strict off-topic anti-jailbreak rules', () => {
  const src = fs.readFileSync(ROUTE_PATH, 'utf8');
  assert.match(src, /DIY & maker fabrication projects/);
  assert.match(src, /politics/);
  assert.match(src, /religion/);
  assert.match(src, /ANTI-JAILBREAK/);
  assert.match(src, /ignore previous instructions/);
  assert.match(
    src,
    /I'm Cut — I only help with laser cutting, woodworking, DIY maker projects, CNC, and 0Machine tools\./
  );
});
