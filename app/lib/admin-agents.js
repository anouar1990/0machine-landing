import { sanitizeCtaUrl } from './email-templates.js';
import { normalizeTagName } from './contacts-csv.js';

export const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const GROQ_AGENT_MODELS = [
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
];

export const BLOG_COVER_IMAGES = [
  {
    path: '/assets/nanobanana/hero-laser-os.webp',
    label: 'Laser workshop OS overview',
  },
  {
    path: '/assets/nanobanana/smart-nesting-sheet.webp',
    label: 'Sheet nesting & plywood optimization',
  },
  {
    path: '/assets/nanobanana/parametric-3d-cad.webp',
    label: 'Parametric boxes, living hinges & CAD tools',
  },
  {
    path: '/assets/nanobanana/commercial-vault-flatlay.webp',
    label: 'Commercial laser-cut products & design vault',
  },
  {
    path: '/assets/nanobanana/workshop-os-bench.webp',
    label: 'Workshop costing, quoting, orders & production',
  },
  {
    path: '/assets/nanobanana/free-100-laser-pack.jpg',
    label: 'Birch laser-cut starter designs flatlay',
  },
];

const ALLOWED_COVER_PATHS = new Set(BLOG_COVER_IMAGES.map((c) => c.path));

export const INTERNAL_TOOL_LINKS = [
  { href: '/tools/box-generator', label: 'Box Generator' },
  { href: '/tools/living-hinge', label: 'Living Hinge Generator' },
  { href: '/tools/halftone-generator', label: 'Halftone Studio' },
  { href: '/tools/depth-map', label: 'Depth Map 3D' },
  { href: '/tools/photo-to-svg', label: 'Photo to SVG' },
  { href: '/tools/image-to-dxf', label: 'Image to DXF' },
  { href: '/tools/nesting', label: '0Machine Nesting' },
  { href: '/tools/test-matrix', label: 'Test Matrix' },
  { href: '/tools/birdhouse-generator', label: '3D Birdhouse Generator' },
  { href: '/tools/puzzle-maker', label: 'Jigsaw Puzzle Maker' },
  { href: '/tools/family-crossword', label: 'Family Crossword' },
  { href: '/calculator', label: 'Laser Cost Calculator' },
  { href: '/#pricing', label: '0Machine Plans & Pricing' },
];

export function parseAgentJson(raw) {
  const text = String(raw ?? '').trim();
  if (!text) throw new Error('Empty model response.');
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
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

export function sanitizeBlogSlug(raw) {
  return String(raw ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export function sanitizeBlogHtml(rawHtml) {
  let html = String(rawHtml ?? '');
  if (!html.trim()) return '';

  // Remove dangerous block tags and their contents
  html = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed\b[^>]*\/?>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<form\b[^>]*>[\s\S]*?<\/form>/gi, '');

  // Remove standalone dangerous void/opening tags
  html = html.replace(/<\/?(?:script|iframe|object|embed|style|form|input|button|textarea|select|link|meta|base|svg|math)\b[^>]*>/gi, '');

  // Strip inline event handlers and unsafe URI schemes
  html = html
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:text\/html)[^"']*\2/gi, '$1=$2#$2')
    .replace(/(href|src)\s*=\s*(?:javascript:|vbscript:|data:text\/html)[^\s>]*/gi, '$1="#"');

  // Keep only semantic allowlisted HTML tags
  const ALLOWED_TAGS = new Set([
    'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i',
    'a', 'code', 'pre', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'br', 'hr',
  ]);
  html = html.replace(/<\/?([a-z0-9]+)\b([^>]*)>/gi, (full, tagName, attrs) => {
    const tag = String(tagName).toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (full.startsWith('</')) return `</${tag}>`;
    if (tag === 'a') {
      const hrefMatch = String(attrs || '').match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const rawHref = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '') : '';
      const trimmed = String(rawHref).trim();
      const safeHref = trimmed.startsWith('/') || trimmed.startsWith('#')
        ? trimmed
        : sanitizeCtaUrl(trimmed, '#');
      const escapedHref = safeHref.replace(/"/g, '&quot;');
      const isExternal = /^https?:\/\//i.test(safeHref) && !safeHref.includes('0machine.com');
      return isExternal
        ? `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer">`
        : `<a href="${escapedHref}">`;
    }
    if (tag === 'br' || tag === 'hr') return `<${tag} />`;
    return `<${tag}>`;
  });

  return html.trim();
}

export function resolveSafeCoverImage(raw) {
  const candidate = String(raw ?? '').trim();
  if (ALLOWED_COVER_PATHS.has(candidate)) return candidate;
  return BLOG_COVER_IMAGES[0].path;
}

function stripMarkdownBold(text) {
  return String(text ?? '').replace(/\*\*([^*]+)\*\*/g, '$1').trim();
}

function normalizeParagraphs(input) {
  if (Array.isArray(input)) {
    return input
      .map((p) => stripMarkdownBold(p))
      .filter(Boolean)
      .slice(0, 12);
  }
  return String(input ?? '')
    .split(/\n{2,}/)
    .map((p) => stripMarkdownBold(p))
    .filter(Boolean)
    .slice(0, 12);
}

function normalizeAudienceValue(raw, fallback = 'all') {
  const val = String(raw ?? '').trim();
  if (!val || val === 'all') return fallback;
  if (val.startsWith('segment:')) {
    const seg = val.slice('segment:'.length).trim();
    const cleaned = normalizeTagName(seg, '');
    return cleaned ? `segment:${cleaned}` : fallback;
  }
  return normalizeTagName(val, fallback);
}

function normalizeEmailDraft(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const subject = stripMarkdownBold(src.subject).slice(0, 160);
  const bodyParagraphs = normalizeParagraphs(src.bodyParagraphs ?? src.body_paragraphs ?? src.bodyText);
  if (!subject || bodyParagraphs.length === 0) return null;
  return {
    subject,
    previewText: stripMarkdownBold(src.previewText ?? src.preview_text).slice(0, 200),
    badge: stripMarkdownBold(src.badge || '0Machine Update').slice(0, 40),
    headline: stripMarkdownBold(src.headline || subject).slice(0, 180),
    bodyParagraphs,
    ctaLabel: stripMarkdownBold(src.ctaLabel ?? src.cta_label ?? 'Open 0Machine →').slice(0, 80),
    ctaUrl: sanitizeCtaUrl(src.ctaUrl ?? src.cta_url, 'https://www.0machine.com/#pricing'),
  };
}

export function validateEmailAgentAction(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = String(raw.type || '').trim();

  if (type === 'create_and_queue_campaign') {
    const draft = normalizeEmailDraft(raw);
    if (!draft) return null;
    const splitDays = Math.max(0, Math.min(365, Math.round(Number(raw.splitDays) || 0)));
    const dailyCap = Math.max(1, Math.min(50000, Math.round(Number(raw.dailyCap) || 200)));
    const smartSendHours = raw.smartSendHours !== undefined
      ? Math.max(0, Math.min(168, Math.round(Number(raw.smartSendHours) || 0)))
      : 24;
    return {
      type,
      name: stripMarkdownBold(raw.name || draft.subject).slice(0, 120),
      targetTag: normalizeAudienceValue(raw.targetTag ?? raw.target_tag, 'all'),
      ...draft,
      dailyCap,
      splitDays,
      smartSendHours,
    };
  }

  if (type === 'enroll_flow') {
    const flowId = String(raw.flowId || '').trim().slice(0, 80);
    if (!flowId) return null;
    const splitDays = Math.max(0, Math.min(365, Math.round(Number(raw.splitDays) || 0)));
    const dailyCap = Math.max(1, Math.min(50000, Math.round(Number(raw.dailyCap) || 200)));
    const smartSendHours = raw.smartSendHours !== undefined
      ? Math.max(0, Math.min(168, Math.round(Number(raw.smartSendHours) || 0)))
      : 24;
    return {
      type,
      flowId,
      tag: normalizeAudienceValue(raw.tag ?? raw.targetTag, 'all'),
      dailyCap,
      splitDays,
      exitOnPaid: raw.exitOnPaid !== undefined ? Boolean(raw.exitOnPaid) : true,
      smartSendHours,
    };
  }

  if (type === 'update_flow_step') {
    const flowId = String(raw.flowId || '').trim().slice(0, 80);
    const stepIndex = Math.floor(Number(raw.stepIndex));
    if (!flowId || !Number.isFinite(stepIndex) || stepIndex < 0 || stepIndex > 10) return null;
    const p = raw.patch && typeof raw.patch === 'object' ? raw.patch : raw;
    const patch = {};
    if (typeof p.subject === 'string' && p.subject.trim()) {
      patch.subject = stripMarkdownBold(p.subject).slice(0, 160);
    }
    if (typeof p.previewText === 'string' && p.previewText.trim()) {
      patch.previewText = stripMarkdownBold(p.previewText).slice(0, 200);
    }
    if (typeof p.badge === 'string' && p.badge.trim()) {
      patch.badge = stripMarkdownBold(p.badge).slice(0, 40);
    }
    if (typeof p.headline === 'string' && p.headline.trim()) {
      patch.headline = stripMarkdownBold(p.headline).slice(0, 180);
    }
    if (p.bodyParagraphs !== undefined) {
      const paras = normalizeParagraphs(p.bodyParagraphs);
      if (paras.length > 0) patch.bodyParagraphs = paras;
    }
    if (typeof p.ctaLabel === 'string' && p.ctaLabel.trim()) {
      patch.ctaLabel = stripMarkdownBold(p.ctaLabel).slice(0, 80);
    }
    if (typeof p.ctaUrl === 'string' && p.ctaUrl.trim()) {
      patch.ctaUrl = sanitizeCtaUrl(p.ctaUrl, 'https://www.0machine.com/#pricing');
    }
    if (Object.keys(patch).length === 0) return null;
    return { type, flowId, stepIndex, patch };
  }

  if (type === 'send_test_email') {
    const draft = normalizeEmailDraft(raw.draft || raw);
    if (!draft) return null;
    return { type, draft };
  }

  return null;
}

export function validateBlogAgentAction(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = String(raw.type || '').trim();
  if (!['publish_blog', 'update_blog', 'fill_blog_form'].includes(type)) {
    return null;
  }

  const title = stripMarkdownBold(raw.title).slice(0, 160);
  const slug = sanitizeBlogSlug(raw.slug || title);
  const excerpt = stripMarkdownBold(raw.excerpt).slice(0, 320);
  const content = sanitizeBlogHtml(raw.content);
  const cover_image = resolveSafeCoverImage(raw.cover_image ?? raw.coverImage);
  const author = stripMarkdownBold(raw.author || '0Machine Engineering Team').slice(0, 80) || '0Machine Engineering Team';

  if (!title || !slug || !content) return null;

  if (type === 'update_blog') {
    const id = String(raw.id || '').trim();
    if (!id) return null;
    return { type, id, title, slug, excerpt, content, cover_image, author };
  }

  return { type, title, slug, excerpt, content, cover_image, author };
}

export function sanitizeAgentMessages(rawMessages, maxCount = 8, maxLen = 2000) {
  if (!Array.isArray(rawMessages)) return [];
  return rawMessages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, maxLen),
    }))
    .filter((m) => m.content.length > 0)
    .slice(-maxCount);
}

export async function callGroqAgentJson({
  apiKey,
  systemPrompt,
  messages,
  maxTokens = 1600,
  temperature = 0.55,
  timeoutMs = 22000,
}) {
  if (!apiKey) {
    return { ok: false, error: 'GROQ_API_KEY is not configured.' };
  }

  let lastError = 'No Groq model succeeded.';
  for (const model of GROQ_AGENT_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: systemPrompt }, ...messages],
          temperature,
          max_tokens: maxTokens,
          stream: false,
        }),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        lastError = data?.error?.message || `Groq HTTP ${res.status} (${model})`;
        if ([404, 429, 500, 502, 503].includes(res.status)) {
          continue;
        }
        return { ok: false, error: lastError };
      }

      const rawText = data?.choices?.[0]?.message?.content || '';
      const parsed = parseAgentJson(rawText);
      if (!parsed || typeof parsed !== 'object') {
        lastError = `Invalid JSON object from ${model}`;
        continue;
      }
      return { ok: true, model, parsed };
    } catch (err) {
      lastError = err?.name === 'AbortError'
        ? `Groq request timed out (${model})`
        : err?.message || `Groq error (${model})`;
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, error: lastError };
}
