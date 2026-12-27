import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../lib/payment-vault";
import { vectorizeAiStencilBuffer } from "../../../lib/stencil-vectorizer";
import { sanitizeLaserSvg } from "../../lib/svg-sanitizer";
import { checkRecraftBalanceAfterGeneration } from "../../lib/recraft-monitor";

export const runtime = "nodejs";
export const maxDuration = 60;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Idempotency-Key",
};

const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9._:-]{8,128}$/;
const CONFIRMED_4XX_STATUSES = new Set([400, 401, 403, 422]);
const RECRAFT_V41_FLASH_MODEL = "recraftv4_1_flash_v2";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_PRIMARY_MODEL = "qwen/qwen3.8-27b";
const GROQ_FALLBACK_MODEL = "openai/gpt-oss-20b";
const GROQ_PROMPT_TIMEOUT_MS = 3500;
const PROVIDER_TIMEOUT_MS = 22000;
const MAX_TOTAL_PROVIDER_BUDGET_MS = 50000;
const PROVIDER_TIMEOUT_CAPS_MS = {
  recraft: 22000,
};
const LEASE_SECONDS = 90;
const LEASE_RENEW_INTERVAL_MS = 25000;
const LEASE_EXTEND_SECONDS = 60;

// In-memory sliding-window rate limiter per verified user (20 requests / minute)
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;

function extractBearerToken(req) {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  return null;
}

const INTAKE_MODE_INTRICATE_REGEX =
  /\b(tie\s*fighter|star\s*wars|starfighter|x-?wing|millennium\s*falcon|spaceship|mech|blueprint|mechanical|intricate|filigree|mandala|clockwork|gears?|engine|cathedral|architecture|eiffel|motorcycle|supercar|dragon|samurai|detailed|skeleton|skull)\b/i;

function normalizeGenerationMode(rawMode, promptText = "") {
  const m = String(rawMode || "cut-engrave").trim().toLowerCase();
  if (
    m === "intricate" ||
    m === "intricate-cut" ||
    m === "detailed" ||
    m === "mechanical" ||
    m === "filigree"
  ) {
    return "intricate";
  }
  if (m === "stencil" || m === "connected-stencil") return "stencil";
  if (m === "keychain" || m === "keychain-medallion") return "keychain";
  if (m === "layered" || m === "layered-scene") return "layered";
  if (INTAKE_MODE_INTRICATE_REGEX.test(promptText)) {
    return "intricate";
  }
  return "cut-engrave";
}

function mapModeToStencilStyle(mode) {
  if (mode === "intricate") return "intricate";
  return mode === "layered" ? "geometric" : "stencil";
}

function computeCanonicalRequestHash({ prompt, mode, targetWidthMm }) {
  const canonicalPayload = JSON.stringify({
    v: 2,
    prompt,
    mode,
    targetWidthMm,
  });
  return crypto.createHash("sha256").update(canonicalPayload, "utf8").digest("hex");
}

function sanitizeStoredImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) return null;
  if (!/^https?:\/\//.test(trimmed)) return null;
  return trimmed;
}

function buildSvgLayersMeta() {
  return {
    cut: "#FF0000 (LightBurn C00 - Cut)",
    score: "#3B82F6 (LightBurn C01 - Score)",
    engrave: "#111111 (LightBurn C02 - Engrave)",
  };
}

async function decodeImageToBuffer(rawSource, signal) {
  if (!rawSource || typeof rawSource !== "string") return null;
  const trimmed = rawSource.trim();
  if (trimmed.startsWith("data:image/")) {
    const commaIdx = trimmed.indexOf(",");
    if (commaIdx === -1) return null;
    return Buffer.from(trimmed.slice(commaIdx + 1), "base64");
  }
  if (/^https?:\/\//.test(trimmed)) {
    const res = await fetch(trimmed, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 0Machine/3.0",
      },
      signal,
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch synthesized artwork (HTTP ${res.status})`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
  return null;
}

/**
 * Stage 1A Primary: Groq Laser CAM Prompt Architect (~150ms, free tier).
 * Converts any raw prompt (Darija, Arabic, French, Spanish, English) into a concise
 * positive-only black-on-white stencil prompt optimized for Recraft V4.1 Flash V2,
 * xTool Creative Space, and LightBurn.
 */
async function enhancePromptWithGroq(userPrompt, mode = "cut-engrave", apiKey) {
  if (!apiKey || !userPrompt) return null;

  const modeGuidance =
    mode === "stencil"
      ? "Single-piece connected stencil where every inner island attaches via clean solid bridge tabs."
      : mode === "keychain"
      ? "Compact medallion silhouette with a solid integrated circular eyelet hole at the top center."
      : mode === "layered"
      ? "Bold layered geometric silhouette built from distinct flat stacked planes with crisp cutouts."
      : mode === "intricate"
      ? "Detailed symmetrical laser-cut filigree and geometric window cutouts with uniform sturdy ribs connected to the outer rim."
      : "Bold centered single-subject graphic with clean closed outer contours and crisp balanced inner cutouts.";

  const systemPrompt = `You are a Laser Cutting CAM Prompt Architect for 0Machine (LightBurn & xTool Creative Space).
Rewrite the user's request (any language: Moroccan Darija, Arabic, French, Spanish, English) into ONE concise 35-to-65-word POSITIVE-ONLY visual prompt for a flat black-and-white raster-to-vector model.

STRICT RULES:
- Output ONLY the final prompt sentence. No quotes around the whole response, no markdown, no explanation.
- Describe ONLY what MUST appear visually. NEVER use negative phrasing or banned words such as: wood, wooden, plaque, 3D, photographic, realistic, gray, grey, gradient, shadow, blur, texture, scenery, backdrop, border, frame (unless the user explicitly asked for a frame).
- Always enforce: flat 2D solid jet-black ink vector stencil illustration centered on pure plain white background, bold clean continuous shapes, sharp smooth edges, high-contrast black-and-white papercut silhouette, generous empty white margin on all four sides.
- Mode rule: ${modeGuidance}
- If the user asks for text, a name, or a quote, keep that exact text uppercase in quotes rendered in bold clean connected stencil lettering.`;

  const callModel = async (model) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GROQ_PROMPT_TIMEOUT_MS);
    try {
      const res = await fetch(GROQ_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `User request: ${userPrompt}\nTarget mode: ${mode}` },
          ],
          temperature: 0.25,
          max_tokens: 180,
          stream: false,
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      return { ok: res.ok, status: res.status, data };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  try {
    let result = await callModel(GROQ_PRIMARY_MODEL);
    if (!result.ok && (result.status === 429 || result.status === 502 || result.status === 503)) {
      result = await callModel(GROQ_FALLBACK_MODEL);
    }
    if (!result.ok) return null;
    const raw = result.data?.choices?.[0]?.message?.content || "";
    const cleaned = raw
      .replace(/^```(?:\w+)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .replace(/^["'`]+|["'`]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 18) {
      return cleaned;
    }
  } catch (err) {
    console.warn("[LaserAI Optimizer] Groq prompt architect skipped:", err?.message || err);
  }
  return null;
}

/**
 * Stage 1B Fallback: Gemini CAM Prompt Enhancer (~1.8s translation/refinement).
 */
async function enhancePromptWithAi(userPrompt, mode = "cut-engrave", apiKey) {
  if (!apiKey || !userPrompt) return null;

  const systemInstruction = `You are a Laser Cutting CAM Prompt Specialist for 0Machine LaserAI Studio.
Convert any raw user prompt (Moroccan Darija, French, English, Arabic, slang, typos) into a single master prompt optimized for AI vector artwork synthesis for LightBurn & xTool laser cutting.

CORE GUIDELINES:
1. Output ONLY the optimized prompt text. Never include conversational filler, explanations, quotes, or markdown backticks.
2. If text, quotes, or writing are requested (e.g. "I love you mom", custom names, dates, quotes, phrases):
   - Enforce exact uppercase text in quotes (e.g. "I LOVE YOU MOM").
   - For stencil mode: specify "bold uppercase stencil lettering with sturdy solid bridge tabs connecting every inner letter island".
   - For cut-engrave/keychain: specify "bold clean connected lettering welded into a single continuous silhouette".
3. For physical laser modes:
   - "stencil": enforce "single-piece connected stencil where every inner island attaches via clean solid bridge tabs".
   - "keychain": enforce "compact medallion silhouette with a solid integrated circular eyelet hole at the top center".
   - "layered": enforce "bold layered geometric silhouette built from distinct flat stacked planes with crisp cutouts".
   - "intricate": enforce "detailed symmetrical laser-cut filigree and geometric window cutouts with uniform sturdy ribs connected to the outer rim".
   - "cut-engrave": enforce "bold centered single-subject graphic with clean closed outer contours and crisp balanced inner cutouts".
4. Positive-only visual phrasing (never include negative words like wood, plaque, 3D, photographic, realistic, gray, gradient, shadow, blur, texture, scenery, border, or frame):
   "Flat 2D solid jet-black ink vector stencil illustration centered on pure plain white background, bold clean continuous shapes, sharp smooth edges, high-contrast black-and-white papercut silhouette, generous empty white margin on all four sides."`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 1800);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `User Prompt: "${userPrompt}"\nTarget Mode: "${mode}"\nGenerate the single optimized LaserAI prompt:`,
              },
            ],
          },
        ],
        systemInstruction: { parts: [{ text: systemInstruction }] },
        generationConfig: { temperature: 0.25, maxOutputTokens: 350 },
      }),
      signal: controller.signal,
    });

    if (res.ok) {
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text && text.length > 20) {
        return text.replace(/^["'`]+|["'`]+$/g, "").trim();
      }
    }
  } catch (err) {
    console.warn("[LaserAI Optimizer] AI enhancer skipped (fallback to regex):", err.message);
  } finally {
    clearTimeout(timeoutId);
  }
  return null;
}

function transformPromptForLaserAi(userPrompt, mode = "cut-engrave") {
  const clean = userPrompt.trim().replace(/[.]+$/, "");
  const quoteMatch = clean.match(/["'«»]([^"'«»]+)["'«»]/);
  const textKeywordMatch = clean.match(
    /\b(?:text|write|written|quote|saying|maktoba|maktoub|ktaba|word|words|name)\s*:?\s*["']?([^"',.;\n]+)["']?/i
  );
  const commonPhrases = clean.match(
    /\b(i love you\s*\w*|happy birthday|welcome|merry christmas|congratulations|baba|mama|mom|dad)\b/i
  );

  let detectedText = quoteMatch
    ? quoteMatch[1].trim()
    : textKeywordMatch
    ? textKeywordMatch[1].trim()
    : commonPhrases
    ? commonPhrases[1].trim()
    : null;

  if (detectedText) {
    const cleanPattern =
      /^(?:f\s*khechba|fkhechba|f\s*lkhcheb|sur\s*bois|on\s*wood|b\s*laser|b\s*l-laser|laser)\s+/i;
    while (cleanPattern.test(detectedText)) {
      detectedText = detectedText.replace(cleanPattern, "").trim();
    }
    detectedText = detectedText
      .replace(/\s+(?:b\s*laser|b\s*l-laser|f\s*khechba|fkhechba|on\s*wood)$/i, "")
      .trim();
  }

  let subjectDescription = clean;
  let typographyDirective = "";

  if (detectedText) {
    const textUpper = detectedText.toUpperCase();
    if (mode === "stencil") {
      typographyDirective = ` Featuring bold uppercase stencil lettering "${textUpper}" with sturdy solid bridge tabs connecting every inner letter island.`;
    } else if (mode === "keychain") {
      typographyDirective = ` Compact medallion emblem featuring bold legible lettering "${textUpper}" inside a clean oval silhouette with a circular top hanging hole.`;
    } else {
      typographyDirective = ` Featuring bold clean connected script lettering "${textUpper}" welded into a single continuous silhouette.`;
    }
    subjectDescription = `clean graphic emblem with the lettering "${textUpper}"`;
  }

  let modeDirective = "Bold clean closed outer contour and balanced crisp inner cutouts.";
  if (mode === "stencil") {
    modeDirective =
      "Single-piece connected stencil where every inner shape attaches via solid bridge tabs.";
  } else if (mode === "keychain") {
    modeDirective =
      "Compact medallion emblem with an integrated circular mounting eyelet hole at the top center.";
  } else if (mode === "layered") {
    modeDirective =
      "Multi-plane geometric papercut silhouette composed of crisp stacked layers.";
  } else if (mode === "intricate") {
    modeDirective =
      "Detailed symmetrical filigree and geometric window cutouts with uniform sturdy connecting ribs attached to the outer rim.";
  }

  return `Flat 2D solid jet-black ink vector stencil illustration of ${subjectDescription}.${typographyDirective} ${modeDirective} Centered on a pure plain white background, bold clean continuous shapes, sharp smooth edges, high-contrast black-and-white papercut silhouette, generous empty white margin on all four sides.`;
}

function checkRateLimit(userKey) {
  const now = Date.now();
  const record = rateLimitMap.get(userKey);

  if (rateLimitMap.size > 2000) {
    for (const [k, data] of rateLimitMap.entries()) {
      if (now > data.resetAt) rateLimitMap.delete(k);
    }
  }

  if (!record || now > record.resetAt) {
    rateLimitMap.set(userKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - 1 };
  }

  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return {
      allowed: false,
      remaining: 0,
      resetInSec: Math.ceil((record.resetAt - now) / 1000),
    };
  }

  record.count += 1;
  return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - record.count };
}

function combineAbortSignals(signals) {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  for (const sig of signals) {
    if (!sig) continue;
    if (sig.aborted) {
      controller.abort();
      return controller.signal;
    }
    sig.addEventListener("abort", onAbort, { once: true });
  }
  return controller.signal;
}

async function runSingleProviderAttempt({
  laserAiPrompt,
  mode,
  clampedWidth,
  recraftKey,
  leaseAbortSignal,
  timeoutMs = PROVIDER_TIMEOUT_MS,
}) {
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);
  const signal = combineAbortSignals([timeoutController.signal, leaseAbortSignal]);
  const stencilStyle = mapModeToStencilStyle(mode);

  const buildRecraftBody = (controlsMode) => {
    const payload = {
      prompt: laserAiPrompt,
      model: RECRAFT_V41_FLASH_MODEL,
      size: "1024x1024",
      image_format: "png",
      response_format: "url",
    };
    if (controlsMode === "full") {
      payload.controls = {
        colors: [{ rgb: [0, 0, 0] }],
        background_color: { rgb: [255, 255, 255] },
      };
    } else if (controlsMode === "colors_only") {
      payload.controls = {
        colors: [{ rgb: [0, 0, 0] }],
      };
    }
    return payload;
  };

  try {
    let rcRes = await fetch("https://external.api.recraft.ai/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${recraftKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildRecraftBody("full")),
      signal,
    });

    if (!rcRes.ok && rcRes.status === 400) {
      const errPeek = await rcRes.text().catch(() => "");
      if (/background_color|controls/i.test(errPeek)) {
        const retryMode = /background_color/i.test(errPeek) ? "colors_only" : "none";
        rcRes = await fetch("https://external.api.recraft.ai/v1/images/generations", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${recraftKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(buildRecraftBody(retryMode)),
          signal,
        });
        if (!rcRes.ok && retryMode === "colors_only" && rcRes.status === 400) {
          const errPeek2 = await rcRes.text().catch(() => "");
          if (/controls/i.test(errPeek2)) {
            rcRes = await fetch("https://external.api.recraft.ai/v1/images/generations", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${recraftKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(buildRecraftBody("none")),
              signal,
            });
          } else {
            return {
              ok: false,
              providerName: "recraft",
              httpStatus: rcRes.status,
              errorMessage: errPeek2.slice(0, 300) || `Recraft HTTP ${rcRes.status}`,
              confirmed4xx: CONFIRMED_4XX_STATUSES.has(rcRes.status),
            };
          }
        }
      } else {
        return {
          ok: false,
          providerName: "recraft",
          httpStatus: rcRes.status,
          errorMessage: errPeek.slice(0, 300) || `Recraft HTTP ${rcRes.status}`,
          confirmed4xx: CONFIRMED_4XX_STATUSES.has(rcRes.status),
        };
      }
    }

    if (!rcRes.ok) {
      const errText = await rcRes.text().catch(() => "");
      return {
        ok: false,
        providerName: "recraft",
        httpStatus: rcRes.status,
        errorMessage: errText.slice(0, 300) || `Recraft HTTP ${rcRes.status}`,
        confirmed4xx: CONFIRMED_4XX_STATUSES.has(rcRes.status),
      };
    }

    const rcData = await rcRes.json();
    const imageUrl = rcData?.data?.[0]?.url || null;
    const imgBuffer = await decodeImageToBuffer(imageUrl, signal);
    if (!imgBuffer || imgBuffer.length < 256) {
      return {
        ok: false,
        providerName: "recraft",
        httpStatus: 200,
        errorMessage: "Recraft returned empty image URL payload.",
        confirmed4xx: false,
      };
    }

    const vectorized = await vectorizeAiStencilBuffer(imgBuffer, {
      targetWidthMm: clampedWidth,
      style: stencilStyle,
    });

    return {
      ok: true,
      providerName: "recraft",
      svg: vectorized.svg,
      rawImageUrl: imageUrl,
      model: RECRAFT_V41_FLASH_MODEL,
      engine: "0machine-laserai-v3",
      stats: vectorized.stats,
    };
  } catch (err) {
    const isAbort = err?.name === "AbortError" || leaseAbortSignal?.aborted;
    return {
      ok: false,
      providerName: "recraft",
      httpStatus: null,
      errorMessage: isAbort
        ? "Provider timeout or lease abort (recraft)"
        : err?.message || "Upstream network failure",
      confirmed4xx: false,
      aborted: isAbort,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(req) {
  const startTime = Date.now();
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdminClient();
  } catch (configErr) {
    console.error("[generate-svg] Config error:", configErr.message);
    return NextResponse.json(
      { error: "Server configuration error." },
      { status: 500, headers: corsHeaders }
    );
  }

  let userId = null;
  let referenceId = null;
  let executionToken = null;
  let leaseTimer = null;

  try {
    // 1. Require and verify Supabase Bearer token server-side
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized: Missing authentication token." },
        { status: 401, headers: corsHeaders }
      );
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return NextResponse.json(
        { error: "Unauthorized: Invalid or expired authentication token." },
        { status: 401, headers: corsHeaders }
      );
    }

    userId = authData.user.id;

    // 2. Per-user sliding-window rate limit
    const rateCheck = checkRateLimit(userId);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rateCheck.resetInSec}s before retrying.` },
        { status: 429, headers: corsHeaders }
      );
    }

    // 3. Input & Idempotency Key Validation
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: corsHeaders }
      );
    }

    const { prompt, mode = "cut-engrave", targetWidthMm = 120 } = body || {};

    if (!prompt || typeof prompt !== "string" || prompt.trim().length < 2) {
      return NextResponse.json(
        { error: "A valid prompt with at least 2 characters is required." },
        { status: 400, headers: corsHeaders }
      );
    }

    if (prompt.trim().length > 600) {
      return NextResponse.json(
        { error: "Prompt is too long. Please keep it under 600 characters." },
        { status: 400, headers: corsHeaders }
      );
    }

    const cleanPrompt = prompt.trim();
    const canonicalMode = normalizeGenerationMode(mode, cleanPrompt);
    const clampedWidth = Math.max(30, Math.min(1000, Math.round(Number(targetWidthMm) || 120)));
    const requestHash = computeCanonicalRequestHash({
      prompt: cleanPrompt,
      mode: canonicalMode,
      targetWidthMm: clampedWidth,
    });

    const explicitKeyRaw =
      req.headers.get("idempotency-key") ||
      (typeof body?.idempotencyKey === "string" ? body.idempotencyKey : null);

    if (explicitKeyRaw !== null && explicitKeyRaw !== undefined && String(explicitKeyRaw).trim() !== "") {
      const cleanKey = String(explicitKeyRaw).trim();
      if (!IDEMPOTENCY_KEY_REGEX.test(cleanKey)) {
        return NextResponse.json(
          {
            error:
              "Invalid Idempotency-Key format. Use 8–128 alphanumeric, hyphen, underscore, colon, or dot characters.",
            code: "INVALID_IDEMPOTENCY_KEY",
          },
          { status: 400, headers: corsHeaders }
        );
      }
      referenceId = `gen_${userId}_${cleanKey}`;
    } else {
      const minuteBucket = Math.floor(Date.now() / 60000);
      referenceId = `gen_${userId}_auto_${requestHash.slice(0, 24)}_${minuteBucket}`;
    }

    // 4. Lock image synthesis strictly to Recraft V4.1 Flash V2 BEFORE debiting user credits
    const geminiApiKey = process.env.GEMINI_API_KEY || "";
    const recraftKey = (process.env.RECRAFT_API_KEY || "").trim();
    const primaryProvider = "recraft";

    if (!recraftKey) {
      return NextResponse.json(
        {
          error: "LaserAI synthesis service is temporarily unconfigured. Zero credits were deducted.",
          code: "AI_PROVIDER_UNCONFIGURED",
        },
        { status: 503, headers: corsHeaders }
      );
    }

    // 5. Gate 1 Atomic Start, Idempotency & Lease Acquisition
    const { data: startRes, error: startErr } = await supabaseAdmin.rpc("start_ai_generation", {
      p_user_id: userId,
      p_credits: 1,
      p_reference_id: referenceId,
      p_request_hash: requestHash,
      p_description: `LaserAI CAD Generation: "${cleanPrompt.slice(0, 30)}"`,
      p_lease_seconds: LEASE_SECONDS,
    });

    if (startErr) {
      const msg = startErr.message || "";
      if (msg.includes("Reference conflict on")) {
        return NextResponse.json(
          {
            error:
              "This Idempotency-Key was already used for a different prompt, style, or dimension.",
            code: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH",
            retryWithNewKey: true,
          },
          { status: 409, headers: corsHeaders }
        );
      }
      console.error("[generate-svg] start_ai_generation error:", msg);
      return NextResponse.json(
        { error: "Failed to initialize AI credit transaction. Please try again." },
        { status: 500, headers: corsHeaders }
      );
    }

    if (!startRes?.success) {
      return NextResponse.json(
        {
          error:
            startRes?.error ||
            "Insufficient AI credits. Please recharge your AI wallet to generate CAD vectors.",
          code: startRes?.code || "INSUFFICIENT_CREDITS",
          balance: startRes?.balance ?? 0,
          required: startRes?.required ?? 1,
        },
        { status: 402, headers: corsHeaders }
      );
    }

    // 6. Strict Gate 1 Duplicate Handling (NEVER call AI provider when duplicate === true)
    if (startRes.duplicate) {
      if (startRes.status === "completed" && startRes.result_svg) {
        return NextResponse.json(
          {
            success: true,
            cached: true,
            referenceId,
            svg: startRes.result_svg,
            imageUrl: startRes.result_image_url || null,
            prompt: cleanPrompt,
            mode: canonicalMode,
            targetWidthMm: clampedWidth,
            remainingCredits: startRes.balance ?? 0,
            model: "0machine-laserai-v3",
            engine: "0machine-laserai-v3",
            layers: buildSvgLayersMeta(),
          },
          { headers: corsHeaders }
        );
      }

      if (startRes.status === "debited") {
        return NextResponse.json(
          {
            success: false,
            error: "Generation is currently in progress. Please wait for it to finish.",
            code: "GENERATION_IN_PROGRESS",
            status: "debited",
            referenceId,
            leaseUntil: startRes.lease_until || null,
            remainingCredits: startRes.balance ?? 0,
          },
          { status: 409, headers: corsHeaders }
        );
      }

      // Terminal states: 'refunded' | 'manual_review'
      return NextResponse.json(
        {
          success: false,
          terminal: true,
          retryWithNewKey: true,
          code:
            startRes.status === "refunded"
              ? "GENERATION_REFUNDED"
              : "GENERATION_MANUAL_REVIEW",
          status: startRes.status,
          referenceId,
          remainingCredits: startRes.balance ?? 0,
          error:
            startRes.status === "refunded"
              ? "Previous attempt failed and your credit was refunded. Please start a new generation."
              : "Previous attempt timed out ambiguously and is queued for credit review. Please start a new generation.",
        },
        { status: 409, headers: corsHeaders }
      );
    }

    // 7. Sole First-Execution Owner (`duplicate === false && status === 'debited'`)
    executionToken = startRes.execution_token;
    let remainingCredits = startRes.balance ?? 0;

    const leaseAbortController = new AbortController();
    leaseTimer = setInterval(async () => {
      try {
        const { data: renewRes } = await supabaseAdmin.rpc("renew_ai_generation_lease", {
          p_user_id: userId,
          p_reference_id: referenceId,
          p_execution_token: executionToken,
          p_extend_seconds: LEASE_EXTEND_SECONDS,
        });
        if (!renewRes?.renewed) {
          leaseAbortController.abort();
        }
      } catch {
        // Ignore transient heartbeat network hiccup; complete_ai_generation fences on lease_until
      }
    }, LEASE_RENEW_INTERVAL_MS);

    // Stage 1: Translate/optimize text prompt (Groq primary -> Gemini fallback -> deterministic positive rules)
    const groqApiKey = (process.env.GROQ_API_KEY || "").trim();
    let laserAiPrompt = null;
    if (groqApiKey) {
      laserAiPrompt = await enhancePromptWithGroq(cleanPrompt, canonicalMode, groqApiKey);
    }
    if (!laserAiPrompt && geminiApiKey) {
      laserAiPrompt = await enhancePromptWithAi(cleanPrompt, canonicalMode, geminiApiKey);
    }
    if (!laserAiPrompt) {
      laserAiPrompt = transformPromptForLaserAi(cleanPrompt, canonicalMode);
    }

    // Stage 2: Recraft V4.1 Flash V2 ONLY (no fallback to other image providers)
    const remainingBudgetMs = MAX_TOTAL_PROVIDER_BUDGET_MS - (Date.now() - startTime);
    let attempt;
    if (leaseAbortController.signal.aborted || remainingBudgetMs < 4000) {
      attempt = {
        ok: false,
        providerName: primaryProvider,
        httpStatus: null,
        errorMessage: "Provider execution aborted due to timeout or lease expiry.",
        confirmed4xx: false,
        aborted: true,
      };
    } else {
      const hopTimeoutMs = Math.min(PROVIDER_TIMEOUT_CAPS_MS.recraft, remainingBudgetMs);
      attempt = await runSingleProviderAttempt({
        laserAiPrompt,
        mode: canonicalMode,
        clampedWidth,
        recraftKey,
        leaseAbortSignal: leaseAbortController.signal,
        timeoutMs: hopTimeoutMs,
      });
    }

    if (!attempt.ok) {
      if (attempt.httpStatus === 400 || attempt.httpStatus === 402) {
        void checkRecraftBalanceAfterGeneration(supabaseAdmin, { forceCheck: true });
      }
      // Confirmed 4xx rejection from recraft (HTTP 400, 401, 403, 422) -> immediate atomic refund
      if (
        attempt.confirmed4xx &&
        attempt.providerName === "recraft" &&
        CONFIRMED_4XX_STATUSES.has(attempt.httpStatus)
      ) {
        await supabaseAdmin.rpc("mark_ai_generation_failure", {
          p_user_id: userId,
          p_reference_id: referenceId,
          p_execution_token: executionToken,
          p_evidence_code: "provider_http_4xx_rejected",
          p_provider_name: attempt.providerName,
          p_http_status: attempt.httpStatus,
          p_provider_error: attempt.errorMessage,
        });

        const { data: refundRes, error: refundErr } = await supabaseAdmin.rpc(
          "refund_ai_credits",
          {
            p_user_id: userId,
            p_original_reference_id: referenceId,
            p_refund_mode: "direct",
            p_worker_id: null,
            p_claim_generation: null,
            p_claim_token: null,
            p_description: `Refund for rejected ${attempt.providerName} generation (HTTP ${attempt.httpStatus})`,
          }
        );

        const refunded = !refundErr && Boolean(refundRes?.success);
        if (refunded && typeof refundRes?.balance === "number") {
          remainingCredits = refundRes.balance;
        }

        executionToken = null;
        return NextResponse.json(
          {
            success: false,
            error: "AI engine rejected the request. Your credit has been refunded.",
            code: "PROVIDER_REJECTED",
            refunded,
            retryWithNewKey: true,
            referenceId,
            remainingCredits,
          },
          { status: 422, headers: corsHeaders }
        );
      }

      // Ambiguous timeout, 402/404, 5xx, network error, or post-provider contour anomaly -> queue via Gate 1
      try {
        const { error: markErr } = await supabaseAdmin.rpc("mark_ai_generation_failure", {
          p_user_id: userId,
          p_reference_id: referenceId,
          p_execution_token: executionToken,
          p_evidence_code: "provider_ambiguous_error",
          p_provider_name: attempt.providerName,
          p_http_status: attempt.httpStatus,
          p_provider_error: attempt.errorMessage,
        });
        if (markErr) {
          console.error("[generate-svg] mark_ai_generation_failure warning:", markErr.message);
        }
      } catch (markErr) {
        console.error("[generate-svg] mark_ai_generation_failure exception:", markErr?.message);
      }

      executionToken = null;
      return NextResponse.json(
        {
          success: false,
          error: attempt.aborted
            ? "AI synthesis timed out. Outcome queued for automatic verification."
            : "AI synthesis encountered an upstream error and has been queued for credit verification.",
          code: "GENERATION_AMBIGUOUS_OUTCOME",
          refunded: false,
          retryWithNewKey: true,
          referenceId,
          remainingCredits,
        },
        { status: attempt.aborted ? 504 : 502, headers: corsHeaders }
      );
    }

    const cleanedSvg = sanitizeLaserSvg(attempt.svg || "");
    const hasValidSvgEnvelope =
      cleanedSvg.includes("<svg") &&
      cleanedSvg.includes("</svg>") &&
      Buffer.byteLength(cleanedSvg, "utf8") <= 1048576;
    const hasGeometry = /<(?:path|circle|rect|polygon|polyline|line)\b/i.test(cleanedSvg);

    if (!hasValidSvgEnvelope || !hasGeometry) {
      try {
        await supabaseAdmin.rpc("mark_ai_generation_failure", {
          p_user_id: userId,
          p_reference_id: referenceId,
          p_execution_token: executionToken,
          p_evidence_code: "provider_ambiguous_error",
          p_provider_name: attempt.providerName || primaryProvider,
          p_http_status: 200,
          p_provider_error: !hasValidSvgEnvelope
            ? "Invalid or oversized SVG envelope"
            : "Empty vector geometry elements",
        });
      } catch {
        // Non-fatal: claim_stale_ai_generations will escalate stale debited rows
      }

      executionToken = null;
      return NextResponse.json(
        {
          success: false,
          error: "Generated artwork contained no valid closed laser contours.",
          code: "INVALID_VECTOR_GEOMETRY",
          refunded: false,
          retryWithNewKey: true,
          referenceId,
          remainingCredits,
        },
        { status: 422, headers: corsHeaders }
      );
    }

    // 8. Atomic Gate 1 Completion (Fenced by executionToken & lease_until, with sanitized image URL)
    const safeImageUrl = sanitizeStoredImageUrl(attempt.rawImageUrl);
    const resultHash = crypto
      .createHash("sha256")
      .update(Buffer.from(cleanedSvg, "utf8"))
      .digest("hex");

    const { data: completeRes, error: completeErr } = await supabaseAdmin.rpc(
      "complete_ai_generation",
      {
        p_user_id: userId,
        p_reference_id: referenceId,
        p_execution_token: executionToken,
        p_result_svg: cleanedSvg,
        p_result_image_url: safeImageUrl,
        p_result_hash: resultHash,
      }
    );

    executionToken = null;

    if (completeErr || !completeRes?.success) {
      console.error(
        `[generate-svg] complete_ai_generation fenced/rejected for ${referenceId}:`,
        completeErr?.message
      );
      return NextResponse.json(
        {
          success: false,
          error: "Generation lease expired before completion could be committed.",
          code: "GENERATION_LEASE_EXPIRED",
          retryWithNewKey: true,
          referenceId,
        },
        { status: 409, headers: corsHeaders }
      );
    }

    const durationMs = Date.now() - startTime;
    console.log(
      `[LaserAI] Completed ${referenceId} via ${attempt.providerName} (${attempt.model}, ${cleanedSvg.length} bytes, ${durationMs}ms, remaining=${remainingCredits})`
    );
    void checkRecraftBalanceAfterGeneration(supabaseAdmin);

    return NextResponse.json(
      {
        success: true,
        cached: false,
        referenceId,
        resultHash,
        svg: cleanedSvg,
        imageUrl: safeImageUrl,
        prompt: cleanPrompt,
        mode: canonicalMode,
        targetWidthMm: clampedWidth,
        remainingCredits,
        model: attempt.model,
        engine: attempt.engine,
        stats: attempt.stats || null,
        layers: buildSvgLayersMeta(),
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    if (userId && referenceId && executionToken) {
      try {
        await supabaseAdmin.rpc("mark_ai_generation_failure", {
          p_user_id: userId,
          p_reference_id: referenceId,
          p_execution_token: executionToken,
          p_evidence_code: "process_interrupted",
          p_provider_name: null,
          p_http_status: null,
          p_provider_error: err?.message || "Unhandled serverless exception",
        });
      } catch {
        // Ignore secondary error while reporting interrupted generation
      }
    }
    console.error("[generate-svg] Unhandled error:", err?.message || err);
    return NextResponse.json(
      { error: "Internal server error occurred." },
      { status: 500, headers: corsHeaders }
    );
  } finally {
    if (leaseTimer) {
      clearInterval(leaseTimer);
    }
  }
}
