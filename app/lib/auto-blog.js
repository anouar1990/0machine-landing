import {
  BLOG_COVER_IMAGES,
  INTERNAL_TOOL_LINKS,
  callGroqAgentJson,
  sanitizeBlogSlug,
  validateBlogAgentAction,
} from './admin-agents.js';
import { sendBarkNotification } from './bark-alerts.js';

export const AUTO_BLOG_EVENT_NAME = 'auto_blog_config';

export const DEFAULT_AUTO_BLOG_CONFIG = {
  enabled: false,
  cadenceDays: 3,
  focusTopic: '',
  notifyBark: true,
  lastRunAt: null,
  lastSlug: null,
  lastTitle: null,
  lastError: null,
};

const JITTER_MS = 60 * 60 * 1000;

export function normalizeAutoBlogConfig(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const parsedDays = Math.floor(Number(src.cadenceDays));
  const cadenceDays = Number.isFinite(parsedDays) && parsedDays > 0
    ? Math.max(1, Math.min(14, parsedDays))
    : DEFAULT_AUTO_BLOG_CONFIG.cadenceDays;

  return {
    enabled: Boolean(src.enabled),
    cadenceDays,
    focusTopic: String(src.focusTopic ?? '').trim().slice(0, 160),
    notifyBark: src.notifyBark === false ? false : true,
    lastRunAt: typeof src.lastRunAt === 'string' && src.lastRunAt ? src.lastRunAt : null,
    lastSlug: typeof src.lastSlug === 'string' && src.lastSlug ? src.lastSlug : null,
    lastTitle: typeof src.lastTitle === 'string' && src.lastTitle ? src.lastTitle : null,
    lastError: typeof src.lastError === 'string' && src.lastError ? src.lastError : null,
  };
}

export function isAutoBlogDue({ config, latestPublishedAt = null, nowMs = Date.now() } = {}) {
  const cfg = normalizeAutoBlogConfig(config);
  if (!cfg.enabled) {
    return { due: false, reason: 'disabled', nextDueAt: null };
  }

  const cadenceMs = cfg.cadenceDays * 24 * 60 * 60 * 1000;
  const pubTs = latestPublishedAt ? new Date(latestPublishedAt).getTime() : 0;
  const runTs = cfg.lastSlug && cfg.lastRunAt ? new Date(cfg.lastRunAt).getTime() : 0;
  const anchorMs = Math.max(
    Number.isFinite(pubTs) ? pubTs : 0,
    Number.isFinite(runTs) ? runTs : 0
  );

  if (!anchorMs) {
    return { due: true, reason: 'no_recent_post', nextDueAt: null };
  }

  if (nowMs - anchorMs >= cadenceMs - JITTER_MS) {
    return { due: true, reason: 'cadence_elapsed', nextDueAt: null };
  }

  return {
    due: false,
    reason: 'waiting_cadence',
    nextDueAt: new Date(anchorMs + cadenceMs).toISOString(),
  };
}

export async function loadAutoBlogConfig(supabaseAdmin) {
  if (!supabaseAdmin) return { ...DEFAULT_AUTO_BLOG_CONFIG };
  try {
    const { data, error } = await supabaseAdmin
      .from('analytics_events')
      .select('metadata, created_at')
      .eq('event_name', AUTO_BLOG_EVENT_NAME)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      console.warn('[AUTO BLOG] Could not load config:', error.message);
      return { ...DEFAULT_AUTO_BLOG_CONFIG };
    }
    return normalizeAutoBlogConfig(data?.metadata || {});
  } catch (err) {
    console.warn('[AUTO BLOG] Could not load config:', err?.message || err);
    return { ...DEFAULT_AUTO_BLOG_CONFIG };
  }
}

export async function saveAutoBlogConfig(supabaseAdmin, patch = {}) {
  const current = await loadAutoBlogConfig(supabaseAdmin);
  const next = normalizeAutoBlogConfig({ ...current, ...(patch || {}) });
  const { error } = await supabaseAdmin.from('analytics_events').insert([
    {
      event_name: AUTO_BLOG_EVENT_NAME,
      page_path: '/admin/blogs',
      session_id: null,
      metadata: next,
    },
  ]);
  if (error) throw error;
  return next;
}

export async function runAutoBlogOnce(
  supabaseAdmin,
  { force = false, apiKey = process.env.GROQ_API_KEY?.trim() } = {}
) {
  const config = await loadAutoBlogConfig(supabaseAdmin);
  const { data: existingBlogs, error: bErr } = await supabaseAdmin
    .from('blogs')
    .select('id, title, slug, published_at')
    .order('published_at', { ascending: false })
    .limit(100);

  if (bErr) {
    return { ok: false, error: bErr.message || 'Failed to read existing blogs.' };
  }

  const blogList = existingBlogs || [];
  const latestPublishedAt = blogList[0]?.published_at || null;
  const existingSlugs = new Set(blogList.map((b) => String(b.slug || '').toLowerCase()));

  if (!force) {
    const dueInfo = isAutoBlogDue({ config, latestPublishedAt });
    if (!dueInfo.due) {
      return {
        ok: true,
        skipped: true,
        reason: dueInfo.reason,
        nextDueAt: dueInfo.nextDueAt,
        config,
      };
    }
  }

  if (!apiKey) {
    const msg = 'GROQ_API_KEY is not configured.';
    await saveAutoBlogConfig(supabaseAdmin, { lastError: msg }).catch(() => {});
    return { ok: false, error: msg };
  }

  const focusNote = config.focusTopic
    ? `\nOPTIONAL FOCUS TOPIC FROM ADMIN: ${config.focusTopic}`
    : '';

  const systemPrompt = `You are the **0Machine Autonomous SEO Blog Writer** for https://www.0machine.com (Laser Cutting, CNC & Woodworking Workshop OS).
Pick the single highest-intent, practical SEO topic NOT already covered by EXISTING PUBLISHED BLOGS.${focusNote}

EXISTING PUBLISHED BLOGS (${blogList.length} total — DO NOT duplicate any of these):
${JSON.stringify(blogList.map((b) => ({ slug: b.slug, title: b.title })))}

VERIFIED INTERNAL LINKS (include 2-3 naturally inside article HTML):
${INTERNAL_TOOL_LINKS.map((l) => `- ${l.href} (${l.label})`).join('\n')}

ALLOWED COVER IMAGES (choose the best match):
${BLOG_COVER_IMAGES.map((c) => `- ${c.path} (${c.label})`).join('\n')}

WRITING RULES:
- Clear, workshop-accurate English guide (700-1000 words) for LightBurn, xTool, Glowforge, CO2, Diode, and Fiber laser makers.
- Realistic numbers (speed mm/s, power %, kerf mm, tube wear $/hr, scrap %, sheet dimensions).
- Zero AI clichés ("In today's fast-paced world", "game-changer", "unlock", "seamless", "It's not X, it's Y").
- Clean semantic HTML ONLY (<h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <em>, <code>, <pre>, <blockquote>, <table>, <thead>, <tbody>, <tr>, <th>, <td>, <a href="...">). No <h1>, no <script>, no inline styles, no Tailwind classes.

Return ONLY valid JSON:
{
  "reply": "1-sentence summary of the topic chosen",
  "action": {
    "type": "publish_blog",
    "title": "...",
    "slug": "kebab-case-slug",
    "excerpt": "130-160 char meta description",
    "cover_image": "/assets/nanobanana/...",
    "content": "<h2>...</h2><p>...</p>"
  }
}`;

  const aiRes = await callGroqAgentJson({
    apiKey,
    systemPrompt,
    messages: [
      {
        role: 'user',
        content: 'Write and publish one fresh high-intent SEO laser cutting or CNC workshop guide now.',
      },
    ],
    maxTokens: 2800,
    temperature: 0.6,
    timeoutMs: 30000,
  });

  if (!aiRes.ok) {
    const errMsg = String(aiRes.error || 'Groq auto-blog generation failed.').slice(0, 240);
    await saveAutoBlogConfig(supabaseAdmin, { lastError: errMsg }).catch(() => {});
    return { ok: false, error: errMsg };
  }

  const candidateAction = aiRes.parsed?.action || aiRes.parsed;
  let article = validateBlogAgentAction({ ...candidateAction, type: 'publish_blog' });
  if (!article) {
    const errMsg = 'Model returned an incomplete blog article.';
    await saveAutoBlogConfig(supabaseAdmin, { lastError: errMsg }).catch(() => {});
    return { ok: false, error: errMsg };
  }

  if (existingSlugs.has(article.slug)) {
    let deduped = sanitizeBlogSlug(`${article.slug}-guide`);
    let n = 2;
    while (existingSlugs.has(deduped) && n < 25) {
      deduped = sanitizeBlogSlug(`${article.slug}-${n}`);
      n += 1;
    }
    article = { ...article, slug: deduped };
  }

  const nowIso = new Date().toISOString();
  const { error: insErr } = await supabaseAdmin.from('blogs').insert([
    {
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt || null,
      content: article.content,
      cover_image: article.cover_image,
      author: article.author || '0Machine Engineering Team',
      published_at: nowIso,
    },
  ]);

  if (insErr) {
    const errMsg = String(insErr.message || 'Database insert failed.').slice(0, 240);
    await saveAutoBlogConfig(supabaseAdmin, { lastError: errMsg }).catch(() => {});
    return { ok: false, error: errMsg };
  }

  const updatedConfig = await saveAutoBlogConfig(supabaseAdmin, {
    lastRunAt: nowIso,
    lastSlug: article.slug,
    lastTitle: article.title,
    lastError: null,
  });

  if (config.notifyBark !== false) {
    await sendBarkNotification({
      title: '0Machine SEO Blog Published',
      body: `${article.title} · /blog/${article.slug}`,
      group: '0Machine Blogs',
      url: `https://www.0machine.com/blog/${article.slug}`,
      level: 'active',
      volume: 5,
    }).catch(() => {});
  }

  return {
    ok: true,
    published: true,
    model: aiRes.model,
    article: {
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt,
      cover_image: article.cover_image,
    },
    config: updatedConfig,
  };
}
