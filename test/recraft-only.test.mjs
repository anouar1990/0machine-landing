import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const routePath = path.resolve(__dirname, '../app/api/generate-svg/route.js');

test('generate-svg is hard-locked to Recraft V4.1 Flash V2 only', () => {
  const src = fs.readFileSync(routePath, 'utf8');

  // Official V4.1 Flash V2 constant and payload fields
  assert.match(src, /const RECRAFT_V41_FLASH_MODEL = "recraftv4_1_flash_v2";/);
  assert.match(src, /https:\/\/external\.api\.recraft\.ai\/v1\/images\/generations/);
  assert.match(src, /model:\s*RECRAFT_V41_FLASH_MODEL/);
  assert.match(src, /size:\s*"1024x1024"/);
  assert.match(src, /response_format:\s*"url"/);

  // Deprecated v1 slug and non-flash Recraft models must not appear
  assert.doesNotMatch(src, /recraftv4_1_flash(?!_v2)/);
  assert.doesNotMatch(src, /recraftv4_1_pro/);
  assert.doesNotMatch(src, /recraftv3/);
  assert.doesNotMatch(src, /process\.env\.RECRAFT_MODEL/);
  assert.doesNotMatch(src, /process\.env\.LASERAI_PROVIDER/);
});

test('generate-svg never falls back to OpenRouter or Gemini image/SVG generation', () => {
  const src = fs.readFileSync(routePath, 'utf8');

  assert.doesNotMatch(src, /openrouter\.ai/i);
  assert.doesNotMatch(src, /OPENROUTER_API_KEY/);
  assert.doesNotMatch(src, /OPENROUTER_RECRAFT_MODEL/);
  assert.doesNotMatch(src, /OPENROUTER_LASERAI_MODEL/);
  assert.doesNotMatch(src, /gemini-2\.5-flash-image/);
  assert.doesNotMatch(src, /gemini-2\.5-flash:generateContent/);
  assert.doesNotMatch(src, /GEMINI_PHOTO_MODEL/);
  assert.doesNotMatch(src, /responseModalities:\s*\["IMAGE"\]/);
  assert.doesNotMatch(src, /providerChain/);
});

test('generate-svg preserves Gate 1 credit safety and SVG sanitization', () => {
  const src = fs.readFileSync(routePath, 'utf8');

  assert.match(src, /sanitizeLaserSvg/);
  assert.match(src, /start_ai_generation/);
  assert.match(src, /renew_ai_generation_lease/);
  assert.match(src, /mark_ai_generation_failure/);
  assert.match(src, /refund_ai_credits/);
  assert.match(src, /complete_ai_generation/);
});

test('photo-to-laser uses Recraft imageToImage (recraftv4_1) exclusively with balance monitoring', () => {
  const p2lPath = path.resolve(__dirname, '../app/api/photo-to-laser/route.js');
  const src = fs.readFileSync(p2lPath, 'utf8');

  assert.match(src, /const RECRAFT_PHOTO_MODEL = "recraftv4_1";/);
  assert.match(src, /https:\/\/external\.api\.recraft\.ai\/v1\/images\/imageToImage/);
  assert.match(src, /formData\.append\("model",\s*RECRAFT_PHOTO_MODEL\)/);
  assert.match(src, /checkRecraftBalanceAfterGeneration/);
  assert.match(src, /sanitizeLaserSvg/);
  assert.match(src, /attempt\.providerName === "recraft"/);
  assert.match(src, /refund_ai_credits/);

  assert.doesNotMatch(src, /openrouter\.ai/i);
  assert.doesNotMatch(src, /OPENROUTER_API_KEY/);
  assert.doesNotMatch(src, /OPENROUTER_PHOTO_MODEL/);
  assert.doesNotMatch(src, /generativelanguage\.googleapis\.com/i);
  assert.doesNotMatch(src, /GEMINI_API_KEY/);
  assert.doesNotMatch(src, /GEMINI_PHOTO_MODEL/);
});
