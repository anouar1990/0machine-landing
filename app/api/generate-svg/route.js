import crypto from "crypto";
import { NextResponse } from "next/server";
import { vectorizeRecraftImage } from "@/lib/recraft-vectorizer";
import { getSupabaseAdminClient } from "../../lib/payment-vault";

export const runtime = "nodejs";
export const maxDuration = 60;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Idempotency-Key",
};

const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9._:-]{8,128}$/;
const CONFIRMED_4XX_STATUSES = new Set([400, 401, 403, 422]);
const PROVIDER_TIMEOUT_MS = 25000;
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

function normalizeGenerationMode(rawMode) {
  const m = String(rawMode || "cut-engrave").trim().toLowerCase();
  if (m === "stencil" || m === "connected-stencil") return "stencil";
  if (m === "keychain" || m === "keychain-medallion") return "keychain";
  if (m === "layered" || m === "layered-scene") return "layered";
  return "cut-engrave";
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
    cut: "#EF4444 (LightBurn Layer 00 Cut)",
    score: "#3B82F6 (LightBurn Layer 01 Score)",
    engrave: "#000000 (LightBurn Layer 02 Engrave)",
  };
}

/**
 * Stage 1 CAM Prompt Enhancer (Optional ~1.8s translation/refinement; falls back to deterministic CAM rules).
 */
async function enhancePromptWithAi(userPrompt, mode = "cut-engrave", apiKey) {
  if (!apiKey || !userPrompt) return null;

  const systemInstruction = `You are a Laser Cutting CAM Prompt Specialist for 0Machine LaserAI Studio.
Convert any raw user prompt (Moroccan Darija, French, English, Arabic, slang, typos) into a single master prompt optimized for Recraft V4.1 Flash to synthesize laser-ready CAD artwork.

CORE GUIDELINES:
1. Output ONLY the optimized prompt text. Never include conversational filler, explanations, quotes, or markdown backticks.
2. If text, quotes, or writing are requested (e.g. "I love you mom", custom names, dates, quotes, phrases):
   - Translate intent into a decorative wooden sign plaque, heart sign, or connected cursive script plaque.
   - Enforce exact uppercase text in quotes (e.g. "I LOVE YOU MOM").
   - For stencil mode: specify "stencil font typography with visible 2mm bridge tabs connecting all letter counter islands".
   - For cut-engrave/keychain: specify "decorative wooden plaque sign with bold engraved lettering and decorative border".
3. For physical laser modes:
   - "stencil": enforce "single-piece laser cut stencil, all interior counter islands connected with visible 2mm bridge tabs, zero loose falling pieces".
   - "keychain": enforce "compact keychain medallion pendant silhouette with integrated circular mounting eyelet hole at the top".
   - "layered": enforce "multi-layer laser cut shadowbox silhouette with cleanly separated depth planes".
   - "cut-engrave": enforce "clean closed perimeter boundary contour, high-contrast solid silhouette".
4. Recraft visual triggers:
   "Pure solid black silhouette (#000000) on isolated pure clean white background (#FFFFFF), ultra-sharp crisp edges, clean closed boundary cut paths, high contrast, flat 2D graphic. Strictly no color, zero gray tones, no gradients, no photorealism, no 3D shading, no background square frames."`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 1800);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${apiKey}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `User Prompt: "${userPrompt}"\nTarget Mode: "${mode}"\nGenerate the single optimized Recraft prompt:`,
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
      typographyDirective = ` Laser cut typography sign plaque featuring the exact legible text quote "${textUpper}". Solid stencil font lettering with visible 2mm bridge tabs connecting all letter counter islands so no loose parts fall out when cut from wood.`;
    } else if (mode === "keychain") {
      typographyDirective = ` Laser cut wooden keychain medallion plaque featuring the bold legible text quote "${textUpper}" inside a clean circular, oval, or heart silhouette boundary with an integrated top mounting hole.`;
    } else {
      typographyDirective = ` Laser cut decorative wooden plaque sign or connected cursive script lettering featuring the exact text quote "${textUpper}". Clean bold stencil typography or connected script letters welded into a single solid wooden piece, inside a decorative wooden plaque, heart, or frame.`;
    }
    subjectDescription = `decorative wooden plaque sign with quote "${textUpper}"`;
  }

  let modeDirective = "Clean closed contour silhouette, solid vector shape, 2D flat artwork.";
  if (mode === "stencil") {
    modeDirective =
      "Single-piece laser cut stencil. All interior counter islands connected with solid bridges, zero loose falling pieces.";
  } else if (mode === "keychain") {
    modeDirective =
      "Compact medallion silhouette emblem, unified closed perimeter boundary contour, laser cut keychain ready.";
  } else if (mode === "layered") {
    modeDirective =
      "Multi-layer laser cut shadowbox silhouette, cleanly separated depth planes, distinct contours.";
  }

  return `Ultra-sharp solid monochrome stencil vector line art of ${subjectDescription}.${typographyDirective} ${modeDirective} High contrast pure solid black shapes (#000000) on an isolated, completely pure clean white background (#FFFFFF). Background completely removed, zero background scenery, zero borders, zero bounding square frames, no rectangular backdrop. Crisp smooth edges, clean closed boundary cut paths. Strictly no colors, zero shades of gray, no soft gradients, no photographic textures, no 3D shading, no blur, no drop shadows. Laser cut CAD/CAM ready.`;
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
  primaryProvider,
  laserAiPrompt,
  cleanPrompt,
  mode,
  clampedWidth,
  recraftKey,
  recraftModel,
  openrouterKey,
  openrouterModel,
  geminiApiKey,
  leaseAbortSignal,
}) {
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), PROVIDER_TIMEOUT_MS);
  const signal = combineAbortSignals([timeoutController.signal, leaseAbortSignal]);

  try {
    if (primaryProvider === "recraft") {
      const rcRes = await fetch("https://external.api.recraft.ai/v1/images/generations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${recraftKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: laserAiPrompt,
          model: recraftModel,
        }),
        signal,
      });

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
      if (!imageUrl) {
        return {
          ok: false,
          providerName: "recraft",
          httpStatus: 200,
          errorMessage: "Recraft returned empty image URL payload.",
          confirmed4xx: false,
        };
      }

      const vectorResult = await vectorizeRecraftImage(imageUrl, {
        mode,
        targetWidthMm: clampedWidth,
      });

      return {
        ok: true,
        svg: vectorResult.svg,
        rawImageUrl: imageUrl,
        model: "0machine-laserai-v2.0",
        engine: "laserai",
      };
    }

    if (primaryProvider === "openrouter") {
      const orRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openrouterKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: openrouterModel,
          messages: [{ role: "user", content: laserAiPrompt }],
        }),
        signal,
      });

      if (!orRes.ok) {
        const errText = await orRes.text().catch(() => "");
        return {
          ok: false,
          providerName: "openrouter",
          httpStatus: orRes.status,
          errorMessage: errText.slice(0, 300) || `OpenRouter HTTP ${orRes.status}`,
          confirmed4xx: CONFIRMED_4XX_STATUSES.has(orRes.status),
        };
      }

      const orData = await orRes.json();
      const imageUrl = orData?.choices?.[0]?.message?.images?.[0]?.image_url?.url || null;
      if (!imageUrl) {
        return {
          ok: false,
          providerName: "openrouter",
          httpStatus: 200,
          errorMessage: "OpenRouter returned no synthesized image payload.",
          confirmed4xx: false,
        };
      }

      const vectorResult = await vectorizeRecraftImage(imageUrl, {
        mode,
        targetWidthMm: clampedWidth,
      });

      return {
        ok: true,
        svg: vectorResult.svg,
        rawImageUrl: imageUrl,
        model: "0machine-laserai-v2.0",
        engine: "laserai",
      };
    }

    // Gemini Direct Vector CAD synthesis (when neither Recraft nor OpenRouter key is configured)
    const systemPrompt = `You are an expert Laser Cutting CAM Engineer and Vector CAD specialist for LightBurn, xTool, and Ruida laser systems.
Generate a high-precision, production-ready, clean closed-contour SVG for: "${cleanPrompt}" (mode: "${mode}").
STRICT RULES:
1. Output valid SVG XML ONLY inside a \`\`\`xml ... \`\`\` block with viewBox="0 0 500 500" width="100%" height="100%".
2. Put closed through-cuts in <g id="CUT_00" data-label="C00 - Cut" stroke="#EF4444" stroke-width="0.8" fill="none">.
3. Put vector scores in <g id="SCORE_01" data-label="C01 - Score" stroke="#3B82F6" stroke-width="0.8" fill="none">.
4. Put solid engravings in <g id="ENGRAVE_02" data-label="C02 - Engrave" fill="#000000" stroke="none">.
5. Never emit raw <text> elements or background bounding rectangles.`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiApiKey}`;
    const gmRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: systemPrompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 8192 },
      }),
      signal,
    });

    if (!gmRes.ok) {
      const errText = await gmRes.text().catch(() => "");
      return {
        ok: false,
        providerName: "gemini",
        httpStatus: gmRes.status,
        errorMessage: errText.slice(0, 300) || `Gemini HTTP ${gmRes.status}`,
        // Gate 1 SQL restricts provider_http_4xx_rejected to ('recraft', 'openrouter')
        confirmed4xx: false,
      };
    }

    const gmData = await gmRes.json();
    const parts = gmData?.candidates?.[0]?.content?.parts || [];
    const fullText = parts.map((p) => (typeof p.text === "string" ? p.text : "")).join("").trim();
    const codeBlockMatch = fullText.match(/```(?:xml|svg)?\s*([\s\S]*?)\s*```/i);
    const candidateText = codeBlockMatch ? codeBlockMatch[1].trim() : fullText;
    const svgMatch =
      candidateText.match(/<svg[\s\S]*?<\/svg>/i) || fullText.match(/<svg[\s\S]*?<\/svg>/i);

    if (!svgMatch) {
      return {
        ok: false,
        providerName: "gemini",
        httpStatus: 200,
        errorMessage: "Gemini response did not contain a valid <svg> block.",
        confirmed4xx: false,
      };
    }

    let cleanedSvg = svgMatch[0].trim().replace(
      /<rect\b[^>]*(?:width\s*=\s*["'](?:500|100%|100)["'][^>]*height\s*=\s*["'](?:500|100%|100)["']|height\s*=\s*["'](?:500|100%|100)["'][^>]*width\s*=\s*["'](?:500|100%|100)["'])[^>]*\/?>/gi,
      ""
    );
    if (!cleanedSvg.includes("xmlns=")) {
      cleanedSvg = cleanedSvg.replace(
        /<svg\b/i,
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"'
      );
    }

    return {
      ok: true,
      svg: cleanedSvg,
      rawImageUrl: null,
      model: "gemini-2.0-flash",
      engine: "gemini",
    };
  } catch (err) {
    const isAbort = err?.name === "AbortError" || leaseAbortSignal?.aborted;
    return {
      ok: false,
      providerName: primaryProvider,
      httpStatus: null,
      errorMessage: isAbort
        ? `Provider timeout or lease abort (${primaryProvider})`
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
    const canonicalMode = normalizeGenerationMode(mode);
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
      // Short-window deterministic fallback key for un-refreshed legacy clients
      const minuteBucket = Math.floor(Date.now() / 60000);
      referenceId = `gen_${userId}_auto_${requestHash.slice(0, 24)}_${minuteBucket}`;
    }

    // 4. Verify upstream AI provider availability BEFORE debiting user credits
    const recraftKey = process.env.RECRAFT_API_KEY || "";
    const recraftModel = process.env.RECRAFT_MODEL || "recraftv4_1_flash";
    const openrouterKey = process.env.OPENROUTER_API_KEY || "";
    const openrouterModel =
      process.env.OPENROUTER_RECRAFT_MODEL || "recraft/recraft-v4.1-flash-v2:free";
    const geminiApiKey = process.env.GEMINI_API_KEY || "";

    const primaryProvider = recraftKey
      ? "recraft"
      : openrouterKey
      ? "openrouter"
      : geminiApiKey
      ? "gemini"
      : null;

    if (!primaryProvider) {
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
            model: "0machine-laserai-v2.0",
            engine: "laserai",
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

    // Stage 1: Translate/optimize prompt (zero user credit impact if skipped)
    let laserAiPrompt = null;
    if (geminiApiKey && primaryProvider !== "gemini") {
      laserAiPrompt = await enhancePromptWithAi(cleanPrompt, canonicalMode, geminiApiKey);
    }
    if (!laserAiPrompt) {
      laserAiPrompt = transformPromptForLaserAi(cleanPrompt, canonicalMode);
    }

    // Stage 2: Execute SINGLE primary paid provider call (enforces provider_attempt_count = 1)
    const attempt = await runSingleProviderAttempt({
      primaryProvider,
      laserAiPrompt,
      cleanPrompt,
      mode: canonicalMode,
      clampedWidth,
      recraftKey,
      recraftModel,
      openrouterKey,
      openrouterModel,
      geminiApiKey,
      leaseAbortSignal: leaseAbortController.signal,
    });

    if (!attempt.ok) {
      // Confirmed 4xx rejection from recraft/openrouter -> immediate atomic refund
      if (
        attempt.confirmed4xx &&
        (attempt.providerName === "recraft" || attempt.providerName === "openrouter") &&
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

      // Ambiguous timeout, 5xx, network error, or post-provider contour anomaly -> NO unsafe auto-refund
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

    const cleanedSvg = attempt.svg || "";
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
      `[LaserAI] Completed ${referenceId} (${cleanedSvg.length} bytes, ${durationMs}ms, remaining=${remainingCredits})`
    );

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
