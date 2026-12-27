import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../../../lib/payment-vault.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const PRIMARY_GROQ_MODEL = 'qwen/qwen3.8-27b';
const FALLBACK_GROQ_MODEL = 'openai/gpt-oss-20b';
const GROQ_TIMEOUT_MS = 15000;

const ADMIN_EMAILS = new Set([
  'admin@0machine.com',
  'anouarkharbache@gmail.com',
  'cooldelodxf@gmail.com',
  'jocasisto@gmail.com',
  'anwarreal120@gmail.com',
  'admin@cooldelo.com',
  'anouar@cooldelo.com',
  'anouar.kharbache@gmail.com',
]);

async function requireAdmin(req) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return {
      errorResponse: NextResponse.json({ error: 'Unauthorized: Missing Bearer access token.' }, { status: 401 }),
    };
  }

  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdminClient();
  } catch (err) {
    console.error('[EMAIL AI CONFIG ERROR]:', err?.message || err);
    return {
      errorResponse: NextResponse.json({ error: 'Server configuration error.' }, { status: 500 }),
    };
  }

  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !user?.email) {
    return {
      errorResponse: NextResponse.json({ error: 'Unauthorized: Invalid or expired session.' }, { status: 401 }),
    };
  }

  const email = user.email.toLowerCase().trim();
  const isAdminClaim = user.app_metadata?.is_admin === true;
  const isConfirmedAdminEmail = Boolean(user.email_confirmed_at) && ADMIN_EMAILS.has(email);

  if (!isAdminClaim && !isConfirmedAdminEmail) {
    return {
      errorResponse: NextResponse.json({ error: 'Forbidden: Administrator privileges required.' }, { status: 403 }),
    };
  }

  return { user, email };
}

function parseJsonObject(raw) {
  const text = String(raw || '').trim();
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Model did not return valid JSON.');
  }
}

async function callGroqJson({ apiKey, model, systemPrompt, userPrompt }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);
  try {
    const res = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.65,
        max_tokens: 900,
        stream: false,
      }),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function POST(req) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GROQ_API_KEY is not configured on the server.' },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const prompt = String(body?.prompt || '').trim().slice(0, 1500);
  const goal = String(body?.goal || 'Special Offer').trim().slice(0, 80);
  const language = String(body?.language || 'English').trim().slice(0, 40);
  const audience = String(body?.audience || 'Past laser & woodworking buyers').trim().slice(0, 120);

  if (!prompt) {
    return NextResponse.json({ error: 'Please describe the email or offer you want Groq to write.' }, { status: 400 });
  }

  const systemPrompt = `You are Cut the Beaver's senior email copywriter for 0Machine (https://www.0machine.com — SaaS Workshop OS for laser cutting, woodworking, CNC, SVG/DXF vectors, 0Machine Nesting, LaserAI Studio, Cost Calculator, Design Vault).
Motto: "Plan it. Cut it. Profit."
The admin may write their prompt in Moroccan Darija, French, Arabic, Spanish, or English — understand it perfectly and write the final email in: ${language}.

Return ONLY a valid JSON object (no markdown fences, no commentary) with EXACT keys:
{
  "subject": "high-converting subject line under 60 chars (may use {{first_name}})",
  "previewText": "inbox preheader under 100 chars",
  "badge": "2-3 uppercase words badge e.g. VIP OFFER",
  "headline": "punchy email headline (may use {{first_name}})",
  "bodyParagraphs": ["paragraph 1", "paragraph 2", "paragraph 3"],
  "ctaLabel": "short action button ending with →",
  "ctaUrl": "https://www.0machine.com/#pricing or https://app.0machine.com"
}

Rules:
- Be concise, warm, authentic, maker-to-maker (NO spammy words like "FREE!!!", NO ALL CAPS screaming, NO robotic fluff).
- Keep bodyParagraphs to 3–4 short punchy paragraphs.
- Do NOT include a sign-off, CEO signature, or company address footer in bodyParagraphs — the 0Machine template appends the CEO signature and company footer automatically.
- Prefer direct links on 0machine.com or app.0machine.com.`;

  const userPrompt = `Campaign goal: ${goal}
Target audience: ${audience}
Output language: ${language}
Admin instructions: ${prompt}`;

  const primaryModel = process.env.GROQ_MODEL?.trim() || PRIMARY_GROQ_MODEL;
  let usedModel = primaryModel;

  try {
    let result = await callGroqJson({ apiKey, model: primaryModel, systemPrompt, userPrompt });
    if (
      !result.ok &&
      (result.status === 429 || result.status === 502 || result.status === 503) &&
      primaryModel !== FALLBACK_GROQ_MODEL
    ) {
      usedModel = FALLBACK_GROQ_MODEL;
      result = await callGroqJson({ apiKey, model: FALLBACK_GROQ_MODEL, systemPrompt, userPrompt });
    }

    if (!result.ok) {
      console.error(`[EMAIL AI] Groq error ${result.status} (model: ${usedModel})`);
      return NextResponse.json(
        { error: 'Groq AI is temporarily busy. Please try again.' },
        { status: result.status === 429 ? 429 : 502 }
      );
    }

    const content = result.data?.choices?.[0]?.message?.content || '';
    const parsed = parseJsonObject(content);

    const draft = {
      subject: String(parsed.subject || 'Your 0Machine Workshop Offer').trim().slice(0, 120),
      previewText: String(parsed.previewText || '').trim().slice(0, 180),
      badge: String(parsed.badge || '0MACHINE OFFER').trim().toUpperCase().slice(0, 32),
      headline: String(parsed.headline || 'Build smarter with 0Machine').trim().slice(0, 140),
      bodyParagraphs: Array.isArray(parsed.bodyParagraphs)
        ? parsed.bodyParagraphs.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 6)
        : [String(parsed.bodyParagraphs || '').trim()].filter(Boolean),
      ctaLabel: String(parsed.ctaLabel || 'Open 0Machine →').trim().slice(0, 60),
      ctaUrl: String(parsed.ctaUrl || 'https://www.0machine.com/#pricing').trim(),
    };

    return NextResponse.json({ ok: true, draft, model: usedModel });
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    console.error('[EMAIL AI ERROR]:', isAbort ? 'timeout' : err?.message || err);
    return NextResponse.json(
      { error: isAbort ? 'Groq timed out. Please retry.' : 'Could not generate email draft.' },
      { status: isAbort ? 504 : 502 }
    );
  }
}
