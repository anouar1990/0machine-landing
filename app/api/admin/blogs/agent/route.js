import { NextResponse } from 'next/server';
import { requireAdminAccess } from '../../../../lib/admin-auth.js';
import {
  BLOG_COVER_IMAGES,
  INTERNAL_TOOL_LINKS,
  callGroqAgentJson,
  sanitizeAgentMessages,
  sanitizeBlogSlug,
  validateBlogAgentAction,
} from '../../../../lib/admin-agents.js';
import {
  isAutoBlogDue,
  loadAutoBlogConfig,
  runAutoBlogOnce,
  saveAutoBlogConfig,
} from '../../../../lib/auto-blog.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 45;

export async function GET(req) {
  const auth = await requireAdminAccess(req, { requiredTab: 'blogs' });
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin } = auth;

  try {
    const [config, { data: latestRow }] = await Promise.all([
      loadAutoBlogConfig(supabaseAdmin),
      supabaseAdmin
        .from('blogs')
        .select('published_at')
        .order('published_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    const dueInfo = isAutoBlogDue({
      config,
      latestPublishedAt: latestRow?.published_at || null,
    });
    return NextResponse.json({ ok: true, config, dueInfo });
  } catch (err) {
    console.error('[AUTO BLOG GET ERROR]:', err?.message || err);
    return NextResponse.json({ error: 'Failed to load Auto-Blog settings.' }, { status: 500 });
  }
}

export async function POST(req) {
  const auth = await requireAdminAccess(req, { requiredTab: 'blogs' });
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin } = auth;

  const apiKey = process.env.GROQ_API_KEY?.trim();

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (body?.action === 'save_autopilot') {
    try {
      const config = await saveAutoBlogConfig(supabaseAdmin, {
        ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
        ...(body.cadenceDays !== undefined ? { cadenceDays: body.cadenceDays } : {}),
        ...(typeof body.focusTopic === 'string' ? { focusTopic: body.focusTopic } : {}),
        ...(typeof body.notifyBark === 'boolean' ? { notifyBark: body.notifyBark } : {}),
      });
      const { data: latestRow } = await supabaseAdmin
        .from('blogs')
        .select('published_at')
        .order('published_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      const dueInfo = isAutoBlogDue({
        config,
        latestPublishedAt: latestRow?.published_at || null,
      });
      return NextResponse.json({ ok: true, config, dueInfo });
    } catch (err) {
      console.error('[AUTO BLOG SAVE ERROR]:', err?.message || err);
      return NextResponse.json({ error: err?.message || 'Failed to save Auto-Blog settings.' }, { status: 500 });
    }
  }

  if (body?.action === 'run_autopilot_now') {
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GROQ_API_KEY is not configured on the server.' },
        { status: 503 }
      );
    }
    const res = await runAutoBlogOnce(supabaseAdmin, { force: true, apiKey });
    if (!res.ok) {
      return NextResponse.json({ error: res.error || 'Auto-Blog generation failed.' }, { status: 502 });
    }
    return NextResponse.json(res);
  }

  if (!apiKey) {
    return NextResponse.json(
      { error: 'GROQ_API_KEY is not configured on the server.' },
      { status: 503 }
    );
  }

  const messages = sanitizeAgentMessages(body?.messages, 8, 2000);
  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    return NextResponse.json({ error: 'Please send a user message.' }, { status: 400 });
  }

  try {
    const { data: existingBlogs, error: bErr } = await supabaseAdmin
      .from('blogs')
      .select('id, title, slug, excerpt, cover_image, published_at')
      .order('published_at', { ascending: false })
      .limit(100);

    if (bErr) throw bErr;
    const blogList = existingBlogs || [];
    const existingSlugs = new Set(blogList.map((b) => String(b.slug || '').toLowerCase()));

    const compactBlogs = blogList.map((b) => ({
      id: b.id,
      slug: b.slug,
      title: b.title,
      cover_image: b.cover_image,
    }));

    const systemPrompt = `You are the **0Machine SEO Blog Agent** inside the 0Machine Admin Console (https://www.0machine.com — Laser Cutting, CNC & Woodworking Workshop OS).

EXISTING PUBLISHED BLOGS (${compactBlogs.length} total — NEVER duplicate these slugs/topics unless updating one by id):
${JSON.stringify(compactBlogs)}

VERIFIED INTERNAL 0MACHINE LINKS (include 2-3 naturally inside article HTML):
${INTERNAL_TOOL_LINKS.map((l) => `- ${l.href} (${l.label})`).join('\n')}

ALLOWED COVER IMAGES (pick the best match):
${BLOG_COVER_IMAGES.map((c) => `- ${c.path} (${c.label})`).join('\n')}

SCOPE & RULES:
- Stay strictly focused on laser cutting, CNC, LightBurn, xTool, Glowforge, kerf calibration, plywood/acrylic nesting, laser job costing, and DIY woodworking shop profitability.
- Reply in the SAME language the admin used (Moroccan Darija, French, Arabic, or English) inside "reply".
- Write SEO blog articles in crisp, practical English (unless admin explicitly requests another language). Zero AI fluff ("In today's fast-paced world", "game-changer", "unlock", "seamless", "It's not X, it's Y"). Use realistic laser specs (speed mm/s, power %, kerf mm, tube depreciation $/hr, scrap %).
- Article "content" MUST be clean semantic HTML using ONLY <h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <em>, <code>, <pre>, <blockquote>, <table>, <thead>, <tbody>, <tr>, <th>, <td>, <a href="...">. NO <h1>, NO <script>, NO inline styles, NO Tailwind classes.
- Aim for thorough, rankable practical guides (~650-1000 words) with clear H2 sections, concrete examples/formulas, and 2-3 internal <a href="/tools/..."> or <a href="/calculator"> links.
- If the admin asks for ideas/audit only, set "action": null.
- When writing or updating a post, return ONE structured "action" object (admin must click Approve before anything publishes):

1. publish_blog:
   { "type": "publish_blog", "title": "...", "slug": "kebab-case-slug", "excerpt": "130-160 char meta description", "cover_image": "/assets/nanobanana/...", "content": "<h2>...</h2><p>...</p>" }
2. update_blog (only when improving an existing article — use its EXACT "id" from EXISTING PUBLISHED BLOGS):
   { "type": "update_blog", "id": "<existing-id>", "title": "...", "slug": "<existing-slug>", "excerpt": "...", "cover_image": "/assets/nanobanana/...", "content": "<h2>...</h2><p>...</p>" }
3. fill_blog_form (when admin wants to draft directly in the editor):
   { "type": "fill_blog_form", "title": "...", "slug": "kebab-case-slug", "excerpt": "...", "cover_image": "/assets/nanobanana/...", "content": "<h2>...</h2><p>...</p>" }

Return ONLY valid JSON (no markdown fences):
{ "reply": "concise response summarizing your advice or draft", "action": null }`;

    const aiRes = await callGroqAgentJson({
      apiKey,
      systemPrompt,
      messages,
      maxTokens: 2800,
      temperature: 0.55,
      timeoutMs: 32000,
    });

    if (!aiRes.ok) {
      return NextResponse.json({ error: aiRes.error || 'SEO Blog Agent failed.' }, { status: 502 });
    }

    const reply = String(aiRes.parsed?.reply || '').trim() || 'Draft ready. Review and approve below.';
    let safeAction = validateBlogAgentAction(aiRes.parsed?.action);

    // Prevent slug collision when publishing a new post
    if (safeAction && safeAction.type === 'publish_blog' && existingSlugs.has(safeAction.slug)) {
      let candidate = sanitizeBlogSlug(`${safeAction.slug}-guide`);
      let n = 2;
      while (existingSlugs.has(candidate) && n < 20) {
        candidate = sanitizeBlogSlug(`${safeAction.slug}-${n}`);
        n += 1;
      }
      safeAction = { ...safeAction, slug: candidate };
    }

    return NextResponse.json({
      ok: true,
      model: aiRes.model,
      reply,
      action: safeAction,
    });
  } catch (err) {
    console.error('[BLOG AGENT ERROR]:', err?.message || err);
    return NextResponse.json({ error: err?.message || 'SEO Blog Agent error.' }, { status: 500 });
  }
}
