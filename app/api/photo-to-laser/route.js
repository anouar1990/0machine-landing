import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../lib/payment-vault";
import { vectorizeAiStencilBuffer } from "../../../lib/stencil-vectorizer";
import { sanitizeLaserSvg } from "../../lib/svg-sanitizer";

export const runtime = "nodejs";
export const maxDuration = 60;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Idempotency-Key",
};

const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9._:-]{8,128}$/;
const CONFIRMED_4XX_STATUSES = new Set([400, 401, 403, 422]);
const PROVIDER_TIMEOUT_MS = 38000;
const LEASE_SECONDS = 90;
const LEASE_RENEW_INTERVAL_MS = 25000;
const LEASE_EXTEND_SECONDS = 60;
const MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB decoded

const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 15;

let sharpModule = null;
async function getSharp() {
  if (!sharpModule) {
    const mod = await import("sharp");
    sharpModule = mod.default || mod;
  }
  return sharpModule;
}

function extractBearerToken(req) {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  return null;
}

function normalizeStyle(rawStyle) {
  const s = String(rawStyle || "stencil").trim().toLowerCase();
  if (s === "line-art" || s === "lineart") return "line-art";
  if (s === "geometric" || s === "low-poly") return "geometric";
  if (s === "engraving" || s === "wood-engrave") return "engraving";
  return "stencil";
}

function buildPhotoToLaserPrompt(style) {
  const baseRules = `STRICT CAD/CAM RULES:
- Preserve the EXACT subject identity, composition, framing, pose, facial expression, and proportions of the input photograph so the output aligns 1:1 with the photo.
- Pure solid pitch-black (#000000) ink artwork on a 100% pure solid flat white (#FFFFFF) background.
- Strictly 2-tone black and white ONLY: ZERO gray tones, ZERO soft gradients, ZERO photographic noise, ZERO fur speckles, ZERO drop shadows, ZERO background scenery, ZERO outer rectangular border or frame.
- Smooth, bold, clean, closed vector-ready shapes suitable for LightBurn CO2/Diode laser cutting and CNC fabrication.`;

  if (style === "line-art") {
    return `Transform this photograph into an ultra-clean, minimalist laser-cutting continuous-style vector line-art illustration.
Draw crisp, uniform-weight bold black contour lines capturing eyes, nose, smile, hair flow, silhouettes, and key mechanical/body edges without any shading or messy cross-hatching.
${baseRules}`;
  }

  if (style === "geometric") {
    return `Transform this photograph into a bold modern geometric / faceted laser-cut wall-art emblem.
Convert the subject into clean angular connected vector facets and bold bridge-connected stencil cutouts like bestselling laser-cut wooden geometric wall art.
${baseRules}`;
  }

  if (style === "engraving") {
    return `Transform this photograph into a high-contrast studio wood-engraving black-and-white vector graphic.
Simplify lighting and texture into bold, deliberate, smooth solid-black graphic shapes with clean white negative-space highlights so it engraves crisply on plywood or slate.
${baseRules}`;
  }

  return `Transform this photograph into a museum-grade, ultra-clean laser-cutting stencil & vector wall-art illustration ready for LightBurn.
Convert complex textures and fur into bold, smooth, flowing graphic vector ribbons and cleanly connected stencil shapes so the subject is instantly recognizable and ready to cut on wood, acrylic, or metal.
${baseRules}`;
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
    return { allowed: true };
  }
  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return { allowed: false, resetInSec: Math.ceil((record.resetAt - now) / 1000) };
  }
  record.count += 1;
  return { allowed: true };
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

function sanitizeStoredImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) return null;
  if (!/^https?:\/\//.test(trimmed)) return null;
  return trimmed;
}

function buildLayersMeta() {
  return {
    cut: "#FF0000 (LightBurn Layer C00 Cut)",
    score: "#3B82F6 (LightBurn Layer C01 Score)",
    engrave: "#111111 (LightBurn Layer C02 Engrave)",
  };
}

async function decodeImageFromResponseUrl(imageUrlOrData, signal) {
  if (typeof imageUrlOrData !== "string" || !imageUrlOrData.trim()) {
    return null;
  }
  const trimmed = imageUrlOrData.trim();
  if (trimmed.startsWith("data:image/")) {
    const commaIdx = trimmed.indexOf(",");
    if (commaIdx === -1) return null;
    return Buffer.from(trimmed.slice(commaIdx + 1), "base64");
  }
  if (/^https?:\/\//.test(trimmed)) {
    const res = await fetch(trimmed, { signal });
    if (!res.ok) {
      throw new Error(`Failed to fetch generated stencil image (HTTP ${res.status})`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
  return null;
}

async function runSinglePhotoAiAttempt({
  primaryProvider,
  normalizedJpegBase64,
  style,
  targetWidthMm,
  openrouterKey,
  openrouterPhotoModel,
  geminiApiKey,
  geminiPhotoModel,
  leaseAbortSignal,
}) {
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), PROVIDER_TIMEOUT_MS);
  const signal = combineAbortSignals([timeoutController.signal, leaseAbortSignal]);
  const prompt = buildPhotoToLaserPrompt(style);

  try {
    if (primaryProvider === "openrouter") {
      const orRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openrouterKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://www.0machine.com",
          "X-Title": "0Machine Photo-to-Laser Studio",
        },
        body: JSON.stringify({
          model: openrouterPhotoModel,
          modalities: ["image", "text"],
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image_url",
                  image_url: {
                    url: `data:image/jpeg;base64,${normalizedJpegBase64}`,
                  },
                },
                {
                  type: "text",
                  text: prompt,
                },
              ],
            },
          ],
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
      const msg = orData?.choices?.[0]?.message;
      let rawImageSource =
        msg?.images?.[0]?.image_url?.url ||
        msg?.images?.[0]?.url ||
        null;

      // Some OpenRouter Gemini adapters return image parts inside content array
      if (!rawImageSource && Array.isArray(msg?.content)) {
        const imgPart = msg.content.find(
          (p) => p?.type === "image_url" && (p?.image_url?.url || p?.url)
        );
        rawImageSource = imgPart?.image_url?.url || imgPart?.url || null;
      }

      const imgBuffer = await decodeImageFromResponseUrl(rawImageSource, signal);
      if (!imgBuffer || imgBuffer.length < 256) {
        return {
          ok: false,
          providerName: "openrouter",
          httpStatus: 200,
          errorMessage: "OpenRouter returned no synthesized stencil image payload.",
          confirmed4xx: false,
        };
      }

      const vectorized = await vectorizeAiStencilBuffer(imgBuffer, {
        targetWidthMm,
        style,
      });

      return {
        ok: true,
        providerName: "openrouter",
        svg: vectorized.svg,
        previewSvg: vectorized.previewSvg,
        stencilDataUrl: vectorized.stencilDataUrl,
        stats: vectorized.stats,
        rawImageUrl: sanitizeStoredImageUrl(rawImageSource),
        model: openrouterPhotoModel,
        engine: "0machine-photo-ai-v1",
      };
    }

    // Direct Gemini Image-to-Image (requires Pay-as-you-go GEMINI_API_KEY)
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiPhotoModel}:generateContent?key=${geminiApiKey}`;
    const gmRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: normalizedJpegBase64,
                },
              },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["IMAGE"],
          temperature: 0.2,
        },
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
    const imgPart = parts.find((p) => p?.inlineData?.data);
    if (!imgPart?.inlineData?.data) {
      return {
        ok: false,
        providerName: "gemini",
        httpStatus: 200,
        errorMessage: "Gemini returned no image payload for photo-to-laser conversion.",
        confirmed4xx: false,
      };
    }

    const imgBuffer = Buffer.from(imgPart.inlineData.data, "base64");
    const vectorized = await vectorizeAiStencilBuffer(imgBuffer, {
      targetWidthMm,
      style,
    });

    return {
      ok: true,
      providerName: "gemini",
      svg: vectorized.svg,
      previewSvg: vectorized.previewSvg,
      stencilDataUrl: vectorized.stencilDataUrl,
      stats: vectorized.stats,
      rawImageUrl: null,
      model: geminiPhotoModel,
      engine: "0machine-photo-ai-v1",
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
    console.error("[photo-to-laser] Config error:", configErr.message);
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
    // 1. Authenticate Supabase Bearer Token
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json(
        {
          error: "Please sign in to convert photos with AI (1 AI Credit per conversion).",
          code: "AUTH_REQUIRED",
        },
        { status: 401, headers: corsHeaders }
      );
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return NextResponse.json(
        { error: "Unauthorized: Invalid or expired session token.", code: "AUTH_REQUIRED" },
        { status: 401, headers: corsHeaders }
      );
    }
    userId = authData.user.id;

    // 2. Per-user sliding window rate limit
    const rate = checkRateLimit(userId);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rate.resetInSec}s before retrying.` },
        { status: 429, headers: corsHeaders }
      );
    }

    // 3. Parse & validate uploaded image payload
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: corsHeaders }
      );
    }

    const { imageDataUrl, style = "stencil", targetWidthMm = 180 } = body || {};
    if (
      typeof imageDataUrl !== "string" ||
      !/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageDataUrl.trim())
    ) {
      return NextResponse.json(
        { error: "Please upload a valid JPG, PNG, or WebP photograph." },
        { status: 400, headers: corsHeaders }
      );
    }

    const b64Payload = imageDataUrl.trim().split(",")[1] || "";
    const rawBuffer = Buffer.from(b64Payload, "base64");
    if (rawBuffer.length < 128 || rawBuffer.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Image file must be between 128 bytes and 6 MB." },
        { status: 400, headers: corsHeaders }
      );
    }

    // Normalize input photo with sharp (<= 768px JPEG) for deterministic hashing & fast AI vision
    const sharp = await getSharp();
    let normalizedJpegBuf;
    try {
      normalizedJpegBuf = await sharp(rawBuffer)
        .rotate()
        .resize(768, 768, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 88 })
        .toBuffer();
    } catch {
      return NextResponse.json(
        { error: "Unable to decode uploaded image. Please try another JPG/PNG photo." },
        { status: 400, headers: corsHeaders }
      );
    }

    const normalizedJpegBase64 = normalizedJpegBuf.toString("base64");
    const canonicalStyle = normalizeStyle(style);
    const clampedWidth = Math.max(40, Math.min(1000, Math.round(Number(targetWidthMm) || 180)));

    const imageSha = crypto.createHash("sha256").update(normalizedJpegBuf).digest("hex");
    const requestHash = crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          v: 1,
          kind: "photo-to-laser",
          imageSha,
          style: canonicalStyle,
          targetWidthMm: clampedWidth,
        }),
        "utf8"
      )
      .digest("hex");

    const explicitKeyRaw =
      req.headers.get("idempotency-key") ||
      (typeof body?.idempotencyKey === "string" ? body.idempotencyKey : null);

    if (explicitKeyRaw !== null && explicitKeyRaw !== undefined && String(explicitKeyRaw).trim() !== "") {
      const cleanKey = String(explicitKeyRaw).trim();
      if (!IDEMPOTENCY_KEY_REGEX.test(cleanKey)) {
        return NextResponse.json(
          {
            error: "Invalid Idempotency-Key format.",
            code: "INVALID_IDEMPOTENCY_KEY",
          },
          { status: 400, headers: corsHeaders }
        );
      }
      referenceId = `p2l_${userId}_${cleanKey}`;
    } else {
      const minuteBucket = Math.floor(Date.now() / 60000);
      referenceId = `p2l_${userId}_auto_${requestHash.slice(0, 24)}_${minuteBucket}`;
    }

    // 4. Verify AI provider configuration BEFORE debiting credits
    const openrouterKey = process.env.OPENROUTER_API_KEY || "";
    const openrouterPhotoModel =
      process.env.OPENROUTER_PHOTO_MODEL || "google/gemini-3.1-flash-lite-image";
    const geminiApiKey = process.env.GEMINI_API_KEY || "";
    const geminiPhotoModel = process.env.GEMINI_PHOTO_MODEL || "gemini-2.5-flash-image";
    const forcedProvider = (process.env.PHOTO_TO_LASER_PROVIDER || "").trim().toLowerCase();

    let primaryProvider = null;
    if (forcedProvider === "gemini" && geminiApiKey) {
      primaryProvider = "gemini";
    } else if (openrouterKey) {
      primaryProvider = "openrouter";
    } else if (geminiApiKey) {
      primaryProvider = "gemini";
    }

    if (!primaryProvider) {
      return NextResponse.json(
        {
          error: "AI Photo-to-Laser engine is currently unconfigured. Zero credits were deducted.",
          code: "AI_PROVIDER_UNCONFIGURED",
        },
        { status: 503, headers: corsHeaders }
      );
    }

    // 5. Gate 1 Atomic Start, Idempotency & Lease Acquisition (1 AI Credit)
    const { data: startRes, error: startErr } = await supabaseAdmin.rpc("start_ai_generation", {
      p_user_id: userId,
      p_credits: 1,
      p_reference_id: referenceId,
      p_request_hash: requestHash,
      p_description: `AI Photo-to-Laser (${canonicalStyle})`,
      p_lease_seconds: LEASE_SECONDS,
    });

    if (startErr) {
      const msg = startErr.message || "";
      if (msg.includes("Reference conflict on")) {
        return NextResponse.json(
          {
            error: "This Idempotency-Key was already used for a different photo or style.",
            code: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH",
            retryWithNewKey: true,
          },
          { status: 409, headers: corsHeaders }
        );
      }
      console.error("[photo-to-laser] start_ai_generation error:", msg);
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
            "Insufficient AI credits. Please recharge your AI wallet to convert photos.",
          code: startRes?.code || "INSUFFICIENT_CREDITS",
          balance: startRes?.balance ?? 0,
          required: startRes?.required ?? 1,
        },
        { status: 402, headers: corsHeaders }
      );
    }

    // 6. Strict Gate 1 Duplicate Handling (NEVER call upstream AI when duplicate === true)
    if (startRes.duplicate) {
      if (startRes.status === "completed" && startRes.result_svg) {
        return NextResponse.json(
          {
            success: true,
            cached: true,
            referenceId,
            svg: startRes.result_svg,
            previewSvg: startRes.result_svg,
            stencilDataUrl: null,
            style: canonicalStyle,
            targetWidthMm: clampedWidth,
            remainingCredits: startRes.balance ?? 0,
            model: primaryProvider === "openrouter" ? openrouterPhotoModel : geminiPhotoModel,
            engine: "0machine-photo-ai-v1",
            layers: buildLayersMeta(),
          },
          { headers: corsHeaders }
        );
      }

      if (startRes.status === "debited") {
        return NextResponse.json(
          {
            success: false,
            error: "Photo conversion is already in progress. Please wait for it to finish.",
            code: "GENERATION_IN_PROGRESS",
            status: "debited",
            referenceId,
            leaseUntil: startRes.lease_until || null,
            remainingCredits: startRes.balance ?? 0,
          },
          { status: 409, headers: corsHeaders }
        );
      }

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
              ? "Previous attempt failed and your credit was refunded. Please start a new conversion."
              : "Previous attempt timed out ambiguously and is queued for verification.",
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
        // Complete RPC fences on lease_until
      }
    }, LEASE_RENEW_INTERVAL_MS);

    const attempt = await runSinglePhotoAiAttempt({
      primaryProvider,
      normalizedJpegBase64,
      style: canonicalStyle,
      targetWidthMm: clampedWidth,
      openrouterKey,
      openrouterPhotoModel,
      geminiApiKey,
      geminiPhotoModel,
      leaseAbortSignal: leaseAbortController.signal,
    });

    if (!attempt.ok) {
      if (
        attempt.confirmed4xx &&
        attempt.providerName === "openrouter" &&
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
            p_description: `Refund for rejected ${attempt.providerName} photo-to-laser (HTTP ${attempt.httpStatus})`,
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
            error: "AI engine rejected the image request. Your credit has been refunded.",
            code: "PROVIDER_REJECTED",
            refunded,
            retryWithNewKey: true,
            referenceId,
            remainingCredits,
          },
          { status: 422, headers: corsHeaders }
        );
      }

      try {
        await supabaseAdmin.rpc("mark_ai_generation_failure", {
          p_user_id: userId,
          p_reference_id: referenceId,
          p_execution_token: executionToken,
          p_evidence_code: "provider_ambiguous_error",
          p_provider_name: attempt.providerName,
          p_http_status: attempt.httpStatus,
          p_provider_error: attempt.errorMessage,
        });
      } catch {
        // Escalated by claim_stale_ai_generations
      }

      executionToken = null;
      return NextResponse.json(
        {
          success: false,
          error:
            attempt.httpStatus === 402 || attempt.httpStatus === 429
              ? "AI image service quota reached temporarily. Your transaction has been queued for automatic verification."
              : attempt.aborted
              ? "AI conversion timed out. Outcome queued for automatic verification."
              : "AI conversion encountered an upstream error and is queued for verification.",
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
    const hasValidSvg =
      cleanedSvg.includes("<svg") &&
      cleanedSvg.includes("</svg>") &&
      Buffer.byteLength(cleanedSvg, "utf8") <= 1048576 &&
      /<(?:path|circle|rect|polygon|polyline|line)\b/i.test(cleanedSvg);

    if (!hasValidSvg) {
      try {
        await supabaseAdmin.rpc("mark_ai_generation_failure", {
          p_user_id: userId,
          p_reference_id: referenceId,
          p_execution_token: executionToken,
          p_evidence_code: "provider_ambiguous_error",
          p_provider_name: attempt.providerName || primaryProvider,
          p_http_status: 200,
          p_provider_error: "Vectorized stencil SVG failed geometry or size validation.",
        });
      } catch {
        // Non-fatal
      }
      executionToken = null;
      return NextResponse.json(
        {
          success: false,
          error: "Generated stencil contained no valid closed laser contours.",
          code: "INVALID_VECTOR_GEOMETRY",
          refunded: false,
          retryWithNewKey: true,
          referenceId,
          remainingCredits,
        },
        { status: 422, headers: corsHeaders }
      );
    }

    // 8. Atomic Gate 1 Completion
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
        p_result_image_url: sanitizeStoredImageUrl(attempt.rawImageUrl),
        p_result_hash: resultHash,
      }
    );

    executionToken = null;

    if (completeErr || !completeRes?.success) {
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
      `[PhotoToLaser] Completed ${referenceId} (${canonicalStyle}, ${cleanedSvg.length} bytes, ${durationMs}ms, remaining=${remainingCredits})`
    );

    return NextResponse.json(
      {
        success: true,
        cached: false,
        referenceId,
        resultHash,
        svg: cleanedSvg,
        previewSvg: attempt.previewSvg,
        stencilDataUrl: attempt.stencilDataUrl,
        style: canonicalStyle,
        targetWidthMm: clampedWidth,
        remainingCredits,
        stats: attempt.stats,
        model: attempt.model,
        engine: attempt.engine,
        layers: buildLayersMeta(),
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
        // Ignore secondary failure
      }
    }
    console.error("[photo-to-laser] Unhandled error:", err?.message || err);
    return NextResponse.json(
      { error: "Internal server error occurred." },
      { status: 500, headers: corsHeaders }
    );
  } finally {
    if (leaseTimer) clearInterval(leaseTimer);
  }
}
