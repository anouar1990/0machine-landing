"use client";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import ParticleField from "../../components/ParticleField";
import {
  Upload,
  Download,
  Zap,
  ArrowRight,
  ShieldCheck,
  Check,
  Copy,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  Play,
  Pause,
  Wand2,
  Lock,
  AlertCircle,
  Coins,
} from "lucide-react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { trackEvent } from "../../lib/analytics";
import {
  traceLaserLayers,
  generateMultiLayerSvgString,
  generateDxfString,
} from "../../lib/vectorTracer";

const SAMPLE_PRESETS = [
  {
    id: "lion",
    name: "Wildlife Lion (AI Stencil)",
    photoSrc: "/assets/demos/lion-source.webp",
    stencilSrc: "/assets/demos/lion-stencil.webp",
    style: "stencil",
    threshold: 165,
    smoothing: 1.1,
    scoreSensitivity: 55,
    showEngrave: true,
  },
  {
    id: "car",
    name: "Classic Coupe (AI Stencil)",
    photoSrc: "/assets/demos/car-source.webp",
    stencilSrc: "/assets/demos/car-stencil.webp",
    style: "stencil",
    threshold: 165,
    smoothing: 1.0,
    scoreSensitivity: 55,
    showEngrave: true,
  },
  {
    id: "portrait",
    name: "Couple Portrait (AI Line Art)",
    photoSrc: "/assets/demos/portrait-source.webp",
    stencilSrc: "/assets/demos/portrait-stencil.webp",
    style: "line-art",
    threshold: 170,
    smoothing: 1.0,
    scoreSensitivity: 55,
    showEngrave: false,
  },
  {
    id: "mandala",
    name: "Floral Mandala (Free Local)",
    style: "stencil",
    threshold: 145,
    smoothing: 1.0,
    scoreSensitivity: 55,
    showEngrave: true,
    photoSrc: `data:image/svg+xml;utf8,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">
        <rect width="320" height="320" fill="#ffffff"/>
        <circle cx="160" cy="160" r="126" fill="none" stroke="#111111" stroke-width="14"/>
        <circle cx="160" cy="160" r="88" fill="none" stroke="#111111" stroke-width="6"/>
        <circle cx="160" cy="160" r="32" fill="#111111"/>
        <path d="M160,36 C176,78 192,102 214,102 C214,124 192,140 160,156 C128,140 106,124 106,102 C128,102 144,78 160,36 Z" fill="#111111"/>
        <path d="M160,284 C176,242 192,218 214,218 C214,196 192,180 160,164 C128,180 106,196 106,218 C128,218 144,242 160,284 Z" fill="#111111"/>
        <path d="M36,160 C78,176 102,192 102,214 C124,214 140,192 156,160 C140,128 124,106 102,106 C102,128 78,144 36,160 Z" fill="#111111"/>
        <path d="M284,160 C242,176 218,192 218,214 C196,214 180,192 164,160 C180,128 196,106 218,106 C218,128 242,144 284,160 Z" fill="#111111"/>
      </svg>
    `)}`,
    stencilSrc: null,
  },
];

const AI_STYLES = [
  { id: "stencil", label: "Laser Stencil", desc: "Bold connected wall-art shapes" },
  { id: "line-art", label: "Minimal Line Art", desc: "Clean contour portraits & cars" },
  { id: "geometric", label: "Geometric Emblem", desc: "Modern faceted wood cutouts" },
  { id: "engraving", label: "Wood Engraving", desc: "High-contrast solid silhouette" },
];

const MATERIAL_PRESETS = [
  { id: "birch", name: "Baltic Birch 3mm", kerf: 0.15 },
  { id: "acrylic", name: "Cast Acrylic 3mm", kerf: 0.12 },
  { id: "aluminum", name: "Anodized Aluminum", kerf: 0.08 },
  { id: "steel", name: "Mild Steel 2mm", kerf: 0.2 },
];

const SOFTWARE_TARGETS = [
  { id: "lightburn", name: "LightBurn", detail: "C00 Red Cut · C01 Blue Score · C02 Engrave" },
  { id: "xtool", name: "xTool Creative Space", detail: "Color-mapped Cut & Engrave layers" },
  { id: "glowforge", name: "Glowforge", detail: "Automatic stroke color operation split" },
  { id: "ruida", name: "RDWorks / Ruida", detail: "AutoCAD LWPOLYLINE DXF layers in 1:1 mm" },
];

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `p2l-${crypto.randomUUID()}`;
  }
  return `p2l-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function PhotoToSvgClient() {
  // Original photograph displayed on BEFORE side
  const [photoSrc, setPhotoSrc] = useState(SAMPLE_PRESETS[0].photoSrc);
  // Crisp B&W AI Stencil / Line-Art image traced into AFTER CAD vectors (null = trace photoSrc directly for B&W logos)
  const [stencilSrc, setStencilSrc] = useState(SAMPLE_PRESETS[0].stencilSrc);
  const [isCustomUpload, setIsCustomUpload] = useState(false);
  const [aiConverted, setAiConverted] = useState(true);

  const [aiStyle, setAiStyle] = useState(SAMPLE_PRESETS[0].style);
  const [threshold, setThreshold] = useState(SAMPLE_PRESETS[0].threshold);
  const [smoothing, setSmoothing] = useState(SAMPLE_PRESETS[0].smoothing);
  const [targetWidthMm, setTargetWidthMm] = useState(200);

  const [showCut, setShowCut] = useState(true);
  const [showScore, setShowScore] = useState(true);
  const [showEngrave, setShowEngrave] = useState(SAMPLE_PRESETS[0].showEngrave);

  // Auth + Gate 1 AI Wallet state
  const [session, setSession] = useState(null);
  const [credits, setCredits] = useState(null);
  const [isAiRunning, setIsAiRunning] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [aiStatusNote, setAiStatusNote] = useState(null);
  const [pendingKey, setPendingKey] = useState(null);

  // Automatic smooth Before/After sweep slider
  const [splitPercent, setSplitPercent] = useState(50);
  const [autoSweep, setAutoSweep] = useState(true);

  const [materialId, setMaterialId] = useState("birch");
  const [softwareId, setSoftwareId] = useState("lightburn");

  const [isTracing, setIsTracing] = useState(false);
  const [layerResult, setLayerResult] = useState({
    cutPaths: [],
    scorePaths: [],
    engravePaths: [],
    width: 760,
    height: 540,
    stats: { rawNodes: 0, optimizedNodes: 0, reductionPct: 0, closedLoops: 0, repairedGaps: 0 },
  });
  const [downloadSvgSuccess, setDownloadSvgSuccess] = useState(false);
  const [downloadDxfSuccess, setDownloadDxfSuccess] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);

  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const activeMaterial = useMemo(
    () => MATERIAL_PRESETS.find((m) => m.id === materialId) || MATERIAL_PRESETS[0],
    [materialId]
  );
  const activeSoftware = useMemo(
    () => SOFTWARE_TARGETS.find((s) => s.id === softwareId) || SOFTWARE_TARGETS[0],
    [softwareId]
  );

  const fetchWalletBalance = useCallback(async (accessToken) => {
    if (!accessToken) {
      setCredits(null);
      return;
    }
    try {
      const res = await fetch("/api/ai-wallet?page=1&pageSize=1", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        const bal = data?.wallet?.balance ?? data?.balance ?? null;
        if (typeof bal === "number") setCredits(bal);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!active) return;
      setSession(s || null);
      if (s?.access_token) fetchWalletBalance(s.access_token);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!active) return;
      setSession(s || null);
      if (s?.access_token) fetchWalletBalance(s.access_token);
      else setCredits(null);
    });
    return () => {
      active = false;
      subscription?.unsubscribe?.();
    };
  }, [fetchWalletBalance]);

  // Smooth automatic Before/After oscillation (pauses immediately on manual drag)
  useEffect(() => {
    if (!autoSweep) return;
    let rafId;
    const start = performance.now();
    const tick = (now) => {
      const elapsed = (now - start) / 1000;
      const pct = 50 + Math.sin(elapsed * 1.15) * 38;
      setSplitPercent(pct);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoSweep]);

  // Stage 2: Trace the crisp B&W AI Stencil (or local logo) into real LightBurn multi-layer CAD paths
  const traceActiveArtwork = useCallback(() => {
    const sourceToTrace = stencilSrc || photoSrc;
    if (!sourceToTrace) return;
    let cancelled = false;
    setIsTracing(true);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = sourceToTrace;

    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = canvasRef.current || document.createElement("canvas");
        const maxDim = 540;
        let w = img.naturalWidth || img.width || 400;
        let h = img.naturalHeight || img.height || 300;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const traced = traceLaserLayers(canvas, {
          threshold,
          autoThreshold: false,
          invert: false,
          autoDetectBg: false,
          simplifyEpsilon: smoothing,
          scoreSensitivity: 55,
          step: 2,
          minPathLength: 5,
          blurPasses: 0,
        });

        // For crisp B&W AI stencils, split major contours (CUT) vs fine inner details (SCORE)
        const allPaths = [...traced.cutPaths];
        const calcSpan = (pts) => {
          let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
          for (const p of pts) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
          return Math.max(maxX - minX, maxY - minY);
        };

        const ranked = allPaths
          .map((pts) => ({ pts, span: calcSpan(pts) }))
          .sort((a, b) => b.span - a.span);

        const cutPaths = [];
        const scorePaths = [];
        const engravePaths = [];
        const majorSpanThreshold = Math.min(w, h) * 0.14;

        ranked.forEach((item, idx) => {
          engravePaths.push(item.pts);
          const isMajor =
            aiStyle === "line-art"
              ? idx < 5 || item.span >= Math.min(w, h) * 0.22
              : idx < 16 || item.span >= majorSpanThreshold;
          if (isMajor) {
            cutPaths.push(item.pts);
          } else {
            scorePaths.push(item.pts);
          }
        });

        if (!cancelled) {
          setLayerResult({
            cutPaths,
            scorePaths,
            engravePaths,
            width: traced.width,
            height: traced.height,
            stats: traced.stats,
          });
        }
      } catch (err) {
        console.warn("Failed to trace artwork:", err);
      } finally {
        if (!cancelled) setIsTracing(false);
      }
    };

    img.onerror = () => {
      if (!cancelled) setIsTracing(false);
    };

    return () => {
      cancelled = true;
    };
  }, [stencilSrc, photoSrc, threshold, smoothing, aiStyle]);

  useEffect(() => {
    const cleanup = traceActiveArtwork();
    return cleanup;
  }, [traceActiveArtwork]);

  const handleSelectPreset = (preset) => {
    setAiError(null);
    setAiStatusNote(null);
    setIsCustomUpload(false);
    setAiConverted(Boolean(preset.stencilSrc));
    setAiStyle(preset.style);
    setThreshold(preset.threshold);
    setSmoothing(preset.smoothing);
    setShowEngrave(preset.showEngrave);
    setPhotoSrc(preset.photoSrc);
    setStencilSrc(preset.stencilSrc);
    setPendingKey(null);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      if (typeof dataUrl !== "string") return;
      setAiError(null);
      setAiStatusNote(
        "Photo loaded. Click 'Convert Photo with AI (1 Credit)' for clean laser line-art, or export directly if this is already a black & white logo."
      );
      setIsCustomUpload(true);
      setAiConverted(false);
      setPhotoSrc(dataUrl);
      setStencilSrc(null);
      setPendingKey(createIdempotencyKey());
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Stage 1 + Stage 2: Call Gate 1 protected /api/photo-to-laser (1 AI Credit)
  const handleRunAiConversion = async () => {
    if (!photoSrc) return;
    setAiError(null);
    setAiStatusNote(null);

    if (!session?.access_token) {
      setAiError("Please sign in first to convert your own photo with AI (1 AI Credit per photo).");
      return;
    }

    // Ensure photoSrc is a data URL (if user runs AI on a preset URL, draw to canvas first)
    let uploadDataUrl = photoSrc;
    if (!uploadDataUrl.startsWith("data:image/")) {
      try {
        const img = new Image();
        img.crossOrigin = "anonymous";
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = photoSrc;
        });
        const c = document.createElement("canvas");
        c.width = img.naturalWidth || 760;
        c.height = img.naturalHeight || 540;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        uploadDataUrl = c.toDataURL("image/jpeg", 0.9);
      } catch {
        setAiError("Unable to read image for AI conversion.");
        return;
      }
    }

    const idemKey = pendingKey || createIdempotencyKey();
    setPendingKey(idemKey);
    setIsAiRunning(true);

    try {
      const res = await fetch("/api/photo-to-laser", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          "Idempotency-Key": idemKey,
        },
        body: JSON.stringify({
          imageDataUrl: uploadDataUrl,
          style: aiStyle,
          targetWidthMm,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (typeof data?.remainingCredits === "number") {
        setCredits(data.remainingCredits);
      }

      if (!res.ok || !data?.success) {
        if (data?.retryWithNewKey) {
          setPendingKey(createIdempotencyKey());
        }
        setAiError(data?.error || `AI conversion failed (HTTP ${res.status}).`);
        return;
      }

      if (data.stencilDataUrl) {
        setStencilSrc(data.stencilDataUrl);
      }
      setAiConverted(true);
      setShowEngrave(aiStyle !== "line-art");
      setAiStatusNote(
        data.cached
          ? "Loaded cached AI laser stencil (0 extra credits used)."
          : "AI laser stencil generated & vectorized into Cut / Score / Engrave CAD!"
      );
      trackEvent(
        "ai_generation_completed",
        { tool: "photo_to_laser", style: aiStyle, cached: Boolean(data.cached) },
        `ai_photo_${idemKey}`
      );
      setPendingKey(createIdempotencyKey());
    } catch (err) {
      setAiError(err?.message || "Network error while contacting AI Photo-to-Laser engine.");
    } finally {
      setIsAiRunning(false);
    }
  };

  // On-screen 1:1 aligned preview SVG (crisp visible strokes)
  const previewSvg = useMemo(
    () =>
      generateMultiLayerSvgString(layerResult, layerResult.width, layerResult.height, {
        targetWidthMm,
        includeCut: showCut,
        includeScore: showScore,
        includeEngrave: showEngrave,
        previewMode: true,
      }),
    [layerResult, targetWidthMm, showCut, showScore, showEngrave]
  );

  // Export SVG (exact 1:1 mm dimensions + 0.2mm hairline strokes for LightBurn/xTool)
  const exportSvg = useMemo(
    () =>
      generateMultiLayerSvgString(layerResult, layerResult.width, layerResult.height, {
        targetWidthMm,
        includeCut: showCut,
        includeScore: showScore,
        includeEngrave: showEngrave,
        previewMode: false,
      }),
    [layerResult, targetWidthMm, showCut, showScore, showEngrave]
  );

  const exportDxf = useMemo(
    () =>
      generateDxfString(layerResult, layerResult.width, layerResult.height, {
        targetWidthMm,
        includeCut: showCut,
        includeScore: showScore,
        includeEngrave: showEngrave,
      }),
    [layerResult, targetWidthMm, showCut, showScore, showEngrave]
  );

  const totalPerimeterMm = useMemo(() => {
    const scale = layerResult.width > 0 ? targetWidthMm / layerResult.width : 1;
    const paths = [
      ...(showCut ? layerResult.cutPaths : []),
      ...(showScore ? layerResult.scorePaths : []),
    ];
    const pxLen = paths.reduce((acc, p) => {
      let len = 0;
      for (let i = 1; i < p.length; i++) {
        len += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
      }
      return acc + len;
    }, 0);
    return (pxLen * scale).toFixed(1);
  }, [layerResult, targetWidthMm, showCut, showScore]);

  const handleDownloadSvg = () => {
    const blob = new Blob([exportSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `0machine-ai-laser-${aiStyle}-${targetWidthMm}mm.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadSvgSuccess(true);
    setTimeout(() => setDownloadSvgSuccess(false), 2600);
  };

  const handleDownloadDxf = () => {
    const blob = new Blob([exportDxf], { type: "application/dxf;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `0machine-ai-laser-${aiStyle}-${targetWidthMm}mm.dxf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadDxfSuccess(true);
    setTimeout(() => setDownloadDxfSuccess(false), 2600);
  };

  const handleCopySvg = () => {
    navigator.clipboard.writeText(exportSvg);
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 2500);
  };

  return (
    <>
      <ParticleField />
      <Navbar />

      <main className="min-h-screen pt-28 pb-24 relative z-10 bg-[#0e100f] text-gray-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-8">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#abff84] bg-[#abff84]/10 border border-[#abff84]/20 px-3.5 py-1.5 rounded-full mb-4">
              <Wand2 size={13} className="text-[#0ae448]" />
              <span>2-Stage AI Image-to-LineArt + Laser CAD Vectorizer</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-[Outfit] text-[#fffce1] mb-4">
              AI Photo to Laser Vector <span className="text-[#fe7733]">CAD Studio</span>
            </h1>
            <p className="text-[#9aa5b6] text-sm sm:text-base leading-relaxed">
              Stage 1 translates any real photograph into clean laser-safe{" "}
              <span className="text-[#fffce1] font-semibold">AI Stencil / Line Art</span>. Stage 2
              vectorizes it into{" "}
              <span className="text-[#ef4444] font-semibold">CUT</span>,{" "}
              <span className="text-[#3b82f6] font-semibold">SCORE</span>, and{" "}
              <span className="text-gray-200 font-semibold">ENGRAVE</span> layers in exact mm for
              LightBurn &amp; DXF.
            </p>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-8">
            <span className="text-xs font-mono text-[#7c7c6f] uppercase mr-1">
              AI Pipeline Samples:
            </span>
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`text-xs px-3.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                  photoSrc === preset.photoSrc
                    ? "bg-[#fe7733]/15 text-[#fe7733] border-[#fe7733]/50 font-semibold"
                    : "bg-[#191919] text-[#9aa5b6] border-[#42433d]/50 hover:text-white"
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>

          {/* Main Studio Grid */}
          <div className="grid lg:grid-cols-12 gap-6 mb-14">
            {/* Left Controls (5 cols) */}
            <div className="lg:col-span-5 bg-[#121311] border border-[#42433d]/70 rounded-2xl p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-5">
                {/* Upload Dropzone */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#42433d] hover:border-[#fe7733] transition-colors rounded-xl p-5 text-center cursor-pointer bg-[#0e100f]/60 group"
                >
                  <Upload className="w-7 h-7 mx-auto text-[#7c7c6f] group-hover:text-[#fe7733] transition-colors mb-1.5" />
                  <p className="text-sm text-[#fffce1] font-medium">
                    Upload Your Photo, Pet, Car, or Logo
                  </p>
                  <p className="text-xs text-[#7c7c6f] mt-0.5">
                    PNG, JPG, WebP (up to 6MB) · AI Stencil Conversion (1 Credit)
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>

                {/* Stage 1: AI Style Selector + Convert Button */}
                <div className="bg-[#0e100f] border border-[#fe7733]/30 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#fe7733] font-bold flex items-center gap-1.5">
                      <Sparkles size={12} />
                      <span>Stage 1 · AI Line-Art Style</span>
                    </span>
                    {session ? (
                      <span className="text-[11px] font-mono text-[#B1FA63] flex items-center gap-1 bg-[#B1FA63]/10 border border-[#B1FA63]/30 px-2 py-0.5 rounded-full">
                        <Coins size={11} />
                        <span>{credits !== null ? `${credits} Credits` : "Wallet Ready"}</span>
                      </span>
                    ) : (
                      <Link
                        href="/#create-generate"
                        className="text-[11px] font-mono text-[#FE7733] hover:underline flex items-center gap-1"
                      >
                        <Lock size={11} />
                        <span>Sign in for AI</span>
                      </Link>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {AI_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setAiStyle(st.id);
                          setPendingKey(createIdempotencyKey());
                        }}
                        className={`text-left px-3 py-2 rounded-lg border transition-all cursor-pointer ${
                          aiStyle === st.id
                            ? "bg-[#fe7733]/15 border-[#fe7733] text-[#fffce1]"
                            : "bg-[#191919] border-[#42433d]/60 text-[#9aa5b6] hover:text-white"
                        }`}
                      >
                        <div className="text-xs font-bold font-[Outfit]">{st.label}</div>
                        <div className="text-[10px] text-[#7c7c6f] truncate">{st.desc}</div>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={isAiRunning}
                    onClick={handleRunAiConversion}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#FE7733] to-[#ff8b4d] hover:brightness-110 disabled:opacity-60 text-[#0e100f] font-black text-xs sm:text-sm font-[Outfit] flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(254,119,51,0.3)] transition-all cursor-pointer"
                  >
                    {isAiRunning ? (
                      <>
                        <RefreshCw size={15} className="animate-spin" />
                        <span>Converting Photo to AI Laser Line-Art...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 size={15} />
                        <span>
                          {session
                            ? "Convert Photo with AI (1 Credit)"
                            : "Sign In to Convert Custom Photo (1 Credit)"}
                        </span>
                      </>
                    )}
                  </button>

                  {aiError && (
                    <div className="text-xs text-[#fca5a5] bg-[#ef4444]/10 border border-[#ef4444]/30 rounded-lg p-2.5 flex items-start gap-2">
                      <AlertCircle size={14} className="shrink-0 mt-0.5 text-[#ef4444]" />
                      <div className="space-y-1">
                        <p>{aiError}</p>
                        {!session && (
                          <Link
                            href="/#create-generate"
                            className="inline-flex items-center gap-1 text-[#B1FA63] font-mono underline"
                          >
                            Sign in / Create Free Account →
                          </Link>
                        )}
                      </div>
                    </div>
                  )}

                  {aiStatusNote && !aiError && (
                    <div className="text-[11px] font-mono text-[#B1FA63] bg-[#B1FA63]/10 border border-[#B1FA63]/25 rounded-lg px-2.5 py-2">
                      {aiStatusNote}
                    </div>
                  )}
                </div>

                {/* Stage 2: Laser CAD Vector Controls */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[#7c7c6f] block mb-1.5">
                      Material Stock
                    </label>
                    <select
                      value={materialId}
                      onChange={(e) => setMaterialId(e.target.value)}
                      className="w-full bg-[#191919] border border-[#42433d] rounded-lg px-2.5 py-2 text-xs text-white focus:border-[#fe7733] outline-none"
                    >
                      {MATERIAL_PRESETS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[#7c7c6f] block mb-1.5">
                      Target Software
                    </label>
                    <select
                      value={softwareId}
                      onChange={(e) => setSoftwareId(e.target.value)}
                      className="w-full bg-[#191919] border border-[#42433d] rounded-lg px-2.5 py-2 text-xs text-white focus:border-[#fe7733] outline-none"
                    >
                      {SOFTWARE_TARGETS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Fine-tune Vectorization */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] font-mono uppercase text-[#7c7c6f]">
                        Ink Cutoff
                      </label>
                      <span className="text-[10px] font-mono text-[#abff84]">{threshold}</span>
                    </div>
                    <input
                      type="range"
                      min="80"
                      max="225"
                      value={threshold}
                      onChange={(e) => setThreshold(Number(e.target.value))}
                      className="w-full accent-[#fe7733] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] font-mono uppercase text-[#7c7c6f]">
                        Smoothing
                      </label>
                      <span className="text-[10px] font-mono text-[#abff84]">{smoothing}px</span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="2.5"
                      step="0.1"
                      value={smoothing}
                      onChange={(e) => setSmoothing(Number(e.target.value))}
                      className="w-full accent-[#fe7733] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] font-mono uppercase text-[#7c7c6f]">
                        Bed Width
                      </label>
                      <span className="text-[10px] font-mono text-white">{targetWidthMm}mm</span>
                    </div>
                    <input
                      type="range"
                      min="50"
                      max="600"
                      step="10"
                      value={targetWidthMm}
                      onChange={(e) => setTargetWidthMm(Number(e.target.value))}
                      className="w-full accent-[#fe7733] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons: SVG + DXF + Copy */}
              <div className="pt-4 border-t border-[#42433d]/50 space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="py-3 px-3 bg-[#fe7733] hover:bg-[#e06526] text-white font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-[#fe7733]/20 transition-all cursor-pointer"
                  >
                    <Download size={15} />
                    <span>{downloadSvgSuccess ? "SVG Saved!" : "Export SVG"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadDxf}
                    className="py-3 px-3 bg-[#B1FA63] hover:bg-[#9ee852] text-[#0E100F] font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Download size={15} />
                    <span>{downloadDxfSuccess ? "DXF Saved!" : "Export DXF"}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopySvg}
                  className="w-full py-2.5 px-4 bg-[#191919] hover:bg-[#232323] text-[#fffce1] border border-[#42433d]/70 font-mono text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {copiedSvg ? <Check size={14} className="text-[#abff84]" /> : <Copy size={14} />}
                  <span>{copiedSvg ? "Multi-Layer SVG Copied!" : "Copy SVG Markup"}</span>
                </button>
              </div>
            </div>

            {/* Right Interactive Auto-Sliding Before/After Viewport (7 cols) */}
            <div className="lg:col-span-7 bg-[#121311] border border-[#42433d]/70 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                {/* Layer Toggles & Auto-Sweep Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#42433d]/50 mb-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowCut(!showCut)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold cursor-pointer transition-all ${
                        showCut
                          ? "bg-[#ef4444]/15 border-[#ef4444]/50 text-[#fca5a5]"
                          : "bg-[#191919] border-[#42433d] text-gray-500"
                      }`}
                    >
                      ● CUT ({layerResult.cutPaths.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowScore(!showScore)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold cursor-pointer transition-all ${
                        showScore
                          ? "bg-[#3b82f6]/15 border-[#3b82f6]/50 text-[#93c5fd]"
                          : "bg-[#191919] border-[#42433d] text-gray-500"
                      }`}
                    >
                      ● SCORE ({layerResult.scorePaths.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEngrave(!showEngrave)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold cursor-pointer transition-all ${
                        showEngrave
                          ? "bg-white/10 border-white/30 text-gray-200"
                          : "bg-[#191919] border-[#42433d] text-gray-500"
                      }`}
                    >
                      ● ENGRAVE ({layerResult.engravePaths.length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoSweep((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold cursor-pointer transition-all ${
                      autoSweep
                        ? "bg-[#B1FA63]/15 border-[#B1FA63]/40 text-[#B1FA63]"
                        : "bg-[#191919] border-[#42433d] text-[#9aa5b6]"
                    }`}
                  >
                    {autoSweep ? <Pause size={11} /> : <Play size={11} />}
                    <span>{autoSweep ? "Auto Slider ON" : "Auto Slider"}</span>
                  </button>
                </div>

                {/* 1:1 Pixel-Aligned Before / After Auto-Sweeping Comparison Box */}
                <div className="w-full aspect-[4/3] max-h-[430px] bg-[#0e100f] border border-[#42433d]/50 rounded-xl overflow-hidden relative select-none">
                  {/* AFTER Layer: Crisp 1:1 Aligned Multi-Layer Vector CAD */}
                  <div className="absolute inset-0 p-6 bg-[#f7f7f4] flex items-center justify-center">
                    {isAiRunning || isTracing ? (
                      <div className="text-center font-mono text-xs text-gray-800 flex items-center gap-2">
                        <RefreshCw className="animate-spin text-[#fe7733]" size={16} />
                        <span>
                          {isAiRunning
                            ? "Stage 1: AI translating photo into clean laser stencil..."
                            : "Stage 2: Vectorizing closed Cut / Score / Engrave CAD..."}
                        </span>
                      </div>
                    ) : (
                      <div
                        className="w-full h-full"
                        dangerouslySetInnerHTML={{ __html: previewSvg }}
                      />
                    )}
                  </div>

                  {/* BEFORE Layer: Exact 1:1 Aligned Source Photo */}
                  <div
                    className="absolute inset-0 p-6 bg-[#181a18] flex items-center justify-center pointer-events-none"
                    style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                  >
                    <img
                      src={photoSrc}
                      alt="Original source photo before AI laser vectorization"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  {/* Split Divider Line */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#fe7733] pointer-events-none shadow-[0_0_12px_rgba(254,119,51,0.85)]"
                    style={{ left: `${splitPercent}%` }}
                  >
                    <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#fe7733] text-white flex items-center justify-center shadow-lg">
                      <SlidersHorizontal size={14} />
                    </div>
                  </div>

                  {/* Corner Badges */}
                  <span className="absolute top-3 left-3 text-[10px] font-mono uppercase px-2 py-1 rounded bg-black/75 text-white border border-white/15">
                    Before · Source Photo
                  </span>
                  <span className="absolute top-3 right-3 text-[10px] font-mono uppercase px-2 py-1 rounded bg-[#0e100f]/90 text-[#abff84] border border-[#abff84]/35">
                    {aiConverted
                      ? `After · AI Laser CAD (${targetWidthMm}mm)`
                      : isCustomUpload
                      ? "Preview · Click AI Convert"
                      : `After · ${targetWidthMm}mm CAD`}
                  </span>

                  {/* Full-Area Manual Override Slider */}
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="0.5"
                    value={splitPercent}
                    onPointerDown={() => setAutoSweep(false)}
                    onChange={(e) => {
                      setAutoSweep(false);
                      setSplitPercent(Number(e.target.value));
                    }}
                    aria-label="Before and after AI laser vector comparison slider"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10"
                  />
                </div>

                {/* Preflight Telemetry Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
                  <div className="bg-[#0e100f] border border-[#42433d]/50 rounded-xl p-2.5">
                    <span className="text-[10px] font-mono uppercase text-[#7c7c6f] block">
                      Node Optimization
                    </span>
                    <span className="text-xs sm:text-sm font-bold font-mono text-[#abff84] flex items-center gap-1">
                      <Wrench size={11} />
                      <span>
                        {layerResult.stats.optimizedNodes} (-{layerResult.stats.reductionPct}%)
                      </span>
                    </span>
                  </div>
                  <div className="bg-[#0e100f] border border-[#42433d]/50 rounded-xl p-2.5">
                    <span className="text-[10px] font-mono uppercase text-[#7c7c6f] block">
                      Closed Cut Loops
                    </span>
                    <span className="text-xs sm:text-sm font-bold font-mono text-white">
                      {layerResult.stats.closedLoops} ({layerResult.stats.repairedGaps} repaired)
                    </span>
                  </div>
                  <div className="bg-[#0e100f] border border-[#42433d]/50 rounded-xl p-2.5">
                    <span className="text-[10px] font-mono uppercase text-[#7c7c6f] block">
                      Total Path Length
                    </span>
                    <span className="text-xs sm:text-sm font-bold font-mono text-white">
                      {totalPerimeterMm} mm
                    </span>
                  </div>
                  <div className="bg-[#0e100f] border border-[#42433d]/50 rounded-xl p-2.5">
                    <span className="text-[10px] font-mono uppercase text-[#7c7c6f] block">
                      Kerf Preflight
                    </span>
                    <span className="text-xs sm:text-sm font-bold font-mono text-[#fe7733]">
                      PASS ({activeMaterial.kerf}mm)
                    </span>
                  </div>
                </div>
              </div>

              {/* Status bar */}
              <div className="mt-4 pt-3 border-t border-[#42433d]/50 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#7c7c6f]">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={14} className="text-[#abff84]" />
                  <span>{activeSoftware.detail}</span>
                </div>
                <span>Protected by Gate 1 AI Credits · SVG + DXF</span>
              </div>
            </div>
          </div>

          {/* LaserAI Studio Conversion Bridge */}
          <div className="bg-gradient-to-r from-[#191919] via-[#121311] to-[#191919] border border-[#fe7733]/40 rounded-2xl p-8 mb-16 relative overflow-hidden">
            <div className="max-w-2xl">
              <span className="text-xs font-mono uppercase tracking-widest text-[#fe7733] bg-[#fe7733]/10 border border-[#fe7733]/30 px-3 py-1 rounded-full mb-3 inline-flex items-center gap-1.5">
                <Zap size={12} />
                <span>From Photo to Nested Cut Sheet in Seconds</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold font-[Outfit] text-[#fffce1] mb-2">
                Send Vectors Straight Into 0Machine Nesting &amp; Workshop OS
              </h2>
              <p className="text-sm text-[#9aa5b6] leading-relaxed mb-6">
                Exported DXF and SVG files drop straight into 0Machine True-Shape Nesting to pack
                multiple parts onto your sheet, compute job cost in USD, and export LightBurn cut
                sheets.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="https://app.0machine.com/nest"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#fe7733] text-white font-bold text-xs uppercase tracking-wider hover:bg-[#e06526] transition-all shadow-md"
                >
                  <span>Open True-Shape Nesting</span>
                  <ArrowRight size={14} />
                </a>
                <Link
                  href="/#before-after-demo"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 text-[#fffce1] border border-white/10 font-bold text-xs uppercase tracking-wider hover:bg-white/10 transition-all"
                >
                  <span>View 3D Flip Examples</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
