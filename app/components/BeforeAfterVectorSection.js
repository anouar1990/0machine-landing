"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Download,
  Wand2,
  RefreshCw,
  RotateCw,
  Play,
  Pause,
} from "lucide-react";
import {
  traceLaserLayers,
  generateMultiLayerSvgString,
  generateDxfString,
} from "../lib/vectorTracer";
import { observeSectionView, trackEvent } from "../lib/analytics";

const FLIP_DEMOS = [
  {
    id: "lion",
    num: "01",
    tag: "AI Stencil + Cut",
    title: "Wildlife Lion Emblem",
    material: "Baltic Birch 3mm · 300mm",
    photoSrc: "/assets/demos/lion-source.webp",
    stencilSrc: "/assets/demos/lion-stencil.webp",
    style: "stencil",
    targetWidthMm: 300,
    threshold: 165,
    smoothing: 1.1,
    includeEngrave: true,
    kerfMm: 0.15,
  },
  {
    id: "car",
    num: "02",
    tag: "AI Metal Wall Art",
    title: "Classic Sports Coupe",
    material: "Mild Steel 2mm · 320mm",
    photoSrc: "/assets/demos/car-source.webp",
    stencilSrc: "/assets/demos/car-stencil.webp",
    style: "stencil",
    targetWidthMm: 320,
    threshold: 165,
    smoothing: 1.0,
    includeEngrave: true,
    kerfMm: 0.2,
  },
  {
    id: "portrait",
    num: "03",
    tag: "AI Minimal Line Art",
    title: "Couple Studio Portrait",
    material: "Baltic Birch 3mm · 220mm",
    photoSrc: "/assets/demos/portrait-source.webp",
    stencilSrc: "/assets/demos/portrait-stencil.webp",
    style: "line-art",
    targetWidthMm: 220,
    threshold: 170,
    smoothing: 1.0,
    includeEngrave: false,
    kerfMm: 0.15,
  },
];

function getPathSpan(pts) {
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
}

export default function BeforeAfterVectorSection() {
  const sectionRef = useRef(null);
  const [tracedMap, setTracedMap] = useState({});
  const [flippedCards, setFlippedCards] = useState({
    lion: false,
    car: true,
    portrait: false,
  });
  const [autoFlip, setAutoFlip] = useState(true);

  useEffect(() => {
    return observeSectionView(sectionRef.current, "before_after_flip_section_view", {
      section: "before_after_flip_cards",
    });
  }, []);

  // Trace the real AI-converted B&W laser stencils into crisp CUT / SCORE / ENGRAVE CAD paths
  useEffect(() => {
    let cancelled = false;

    FLIP_DEMOS.forEach((demo) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = demo.stencilSrc;

      img.onload = () => {
        if (cancelled) return;
        try {
          const canvas = document.createElement("canvas");
          const maxDim = 480;
          let w = img.naturalWidth || 480;
          let h = img.naturalHeight || 360;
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

          const rawTraced = traceLaserLayers(canvas, {
            threshold: demo.threshold,
            invert: false,
            autoDetectBg: false,
            simplifyEpsilon: demo.smoothing,
            scoreSensitivity: 55,
            step: 2,
            minPathLength: 5,
            blurPasses: 0,
          });

          const ranked = rawTraced.cutPaths
            .map((pts) => ({ pts, span: getPathSpan(pts) }))
            .sort((a, b) => b.span - a.span);

          const cutPaths = [];
          const scorePaths = [];
          const engravePaths = [];
          const majorSpan = Math.min(w, h) * 0.14;

          ranked.forEach((item, idx) => {
            if (demo.includeEngrave) engravePaths.push(item.pts);
            const isMajor =
              demo.style === "line-art"
                ? idx < 5 || item.span >= Math.min(w, h) * 0.22
                : idx < 16 || item.span >= majorSpan;
            if (isMajor) {
              cutPaths.push(item.pts);
            } else {
              scorePaths.push(item.pts);
            }
          });

          const cleanResult = {
            cutPaths,
            scorePaths,
            engravePaths,
            width: rawTraced.width,
            height: rawTraced.height,
            stats: rawTraced.stats,
          };

          const previewSvg = generateMultiLayerSvgString(
            cleanResult,
            cleanResult.width,
            cleanResult.height,
            {
              targetWidthMm: demo.targetWidthMm,
              includeCut: true,
              includeScore: true,
              includeEngrave: demo.includeEngrave,
              previewMode: true,
            }
          );

          if (!cancelled) {
            setTracedMap((prev) => ({
              ...prev,
              [demo.id]: { result: cleanResult, previewSvg },
            }));
          }
        } catch (err) {
          console.warn(`[FlipCard ${demo.id}] Trace error:`, err);
        }
      };
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Automatic staggered flip wave (pauses immediately when user clicks a card)
  useEffect(() => {
    if (!autoFlip) return;
    let step = 0;
    const timer = setInterval(() => {
      const targetId = FLIP_DEMOS[step % FLIP_DEMOS.length].id;
      setFlippedCards((prev) => ({ ...prev, [targetId]: !prev[targetId] }));
      step += 1;
    }, 3000);
    return () => clearInterval(timer);
  }, [autoFlip]);

  const toggleSingleCard = (id) => {
    setAutoFlip(false);
    setFlippedCards((prev) => ({ ...prev, [id]: !prev[id] }));
    trackEvent("before_after_flip_card_toggle", { demo: id });
  };

  const handleFlipAll = () => {
    setAutoFlip(false);
    const anyUnflipped = FLIP_DEMOS.some((d) => !flippedCards[d.id]);
    const next = {};
    FLIP_DEMOS.forEach((d) => {
      next[d.id] = anyUnflipped;
    });
    setFlippedCards(next);
    trackEvent("before_after_flip_all", { flipped: anyUnflipped });
  };

  const handleDownload = (e, demo, format) => {
    e.stopPropagation();
    const entry = tracedMap[demo.id];
    if (!entry?.result) return;
    trackEvent("before_after_sample_download", { demo: demo.id, format });
    const content =
      format === "dxf"
        ? generateDxfString(entry.result, entry.result.width, entry.result.height, {
            targetWidthMm: demo.targetWidthMm,
            includeCut: true,
            includeScore: true,
            includeEngrave: demo.includeEngrave,
          })
        : generateMultiLayerSvgString(entry.result, entry.result.width, entry.result.height, {
            targetWidthMm: demo.targetWidthMm,
            includeCut: true,
            includeScore: true,
            includeEngrave: demo.includeEngrave,
            previewMode: false,
          });

    const blob = new Blob([content], {
      type: format === "dxf" ? "application/dxf;charset=utf-8" : "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `0machine-ai-${demo.id}-${demo.targetWidthMm}mm.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="before-after-demo"
      ref={sectionRef}
      className="relative py-16 sm:py-24 bg-[#090B0A] border-b border-white/[0.08] overflow-hidden scroll-mt-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/3 w-[520px] h-[340px] rounded-full bg-[#B1FA63]/8 blur-[130px]"
      />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#B1FA63]">
              Before &amp; After · 2-Stage AI Photo-to-Laser Pipeline
            </span>
            <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.025em] mt-1.5">
              Flip Any Photo Into{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FE7733] to-[#B1FA63]">
                Cut-Ready Laser Vectors.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-[#9AA5B6] mt-2">
              Our AI Image-to-LineArt model converts raw photos into clean stencils, then traces
              production{" "}
              <span className="text-[#ef4444] font-semibold">CUT</span>,{" "}
              <span className="text-[#3b82f6] font-semibold">SCORE</span>, and{" "}
              <span className="text-white font-semibold">ENGRAVE</span>{" "}layers for LightBurn &amp;
              DXF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAutoFlip((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-mono font-bold border transition-all cursor-pointer ${
                autoFlip
                  ? "bg-[#B1FA63]/15 text-[#B1FA63] border-[#B1FA63]/40"
                  : "bg-[#131614] text-[#9AA5B6] border-white/12 hover:text-white"
              }`}
            >
              {autoFlip ? <Pause size={12} /> : <Play size={12} />}
              <span>{autoFlip ? "Auto Flip ON" : "Auto Flip"}</span>
            </button>

            <button
              type="button"
              onClick={handleFlipAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold font-[Outfit] bg-white/[0.06] hover:bg-white/12 text-[#FFFCE1] border border-white/12 transition-all cursor-pointer"
            >
              <RotateCw size={13} />
              <span>Flip All Cards</span>
            </button>
          </div>
        </div>

        {/* 3D Flip Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FLIP_DEMOS.map((demo) => {
            const isFlipped = !!flippedCards[demo.id];
            const entry = tracedMap[demo.id];

            return (
              <div
                key={demo.id}
                onClick={() => toggleSingleCard(demo.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleSingleCard(demo.id);
                  }
                }}
                aria-label={`${demo.title} — Click to flip between Before Source Photo and After Cut-Ready CAD`}
                className="group h-[435px] cursor-pointer outline-none"
                style={{ perspective: "1200px" }}
              >
                <div
                  className="relative w-full h-full transition-transform duration-700"
                  style={{
                    transformStyle: "preserve-3d",
                    transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  {/* FRONT FACE: BEFORE (Raw Studio Photograph) */}
                  <div
                    className="absolute inset-0 rounded-3xl overflow-hidden bg-[#121513] border border-white/12 shadow-[0_20px_50px_rgba(0,0,0,0.45)] flex flex-col justify-between"
                    style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
                  >
                    <div className="relative flex-1 bg-[#181B19] overflow-hidden">
                      <img
                        src={demo.photoSrc}
                        alt={`${demo.title} original source photograph`}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#121513] via-transparent to-black/40" />

                      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/75 text-white border border-white/15 backdrop-blur-sm">
                          Before · Source Photo
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-[#FE7733]/90 text-[#0E100F]">
                          {demo.num}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 bg-[#121513] border-t border-white/10">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#9AA5B6] mb-1">
                        <span className="text-[#FE7733]">{demo.tag}</span>
                        <span>{demo.material}</span>
                      </div>
                      <h3 className="text-lg font-black text-[#FFFCE1] font-[Outfit]">
                        {demo.title}
                      </h3>
                      <div className="mt-3 flex items-center justify-between text-xs font-mono text-[#B1FA63]">
                        <span className="inline-flex items-center gap-1.5">
                          <RotateCw size={12} />
                          <span>Click to Flip → AI Laser CAD</span>
                        </span>
                        <ArrowRight size={13} />
                      </div>
                    </div>
                  </div>

                  {/* BACK FACE: AFTER (Real AI Stencil -> Multi-Layer Laser Vectors) */}
                  <div
                    className="absolute inset-0 rounded-3xl overflow-hidden bg-[#121513] border-2 border-[#FE7733]/70 shadow-[0_20px_60px_rgba(254,119,51,0.18)] flex flex-col justify-between"
                    style={{
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                    }}
                  >
                    <div className="relative flex-1 bg-[#f7f7f4] p-4 flex items-center justify-center overflow-hidden">
                      {!entry ? (
                        <div className="flex items-center gap-2 text-xs font-mono text-gray-700">
                          <RefreshCw size={14} className="animate-spin text-[#FE7733]" />
                          <span>Vectorizing AI Stencil...</span>
                        </div>
                      ) : (
                        <div
                          className="w-full h-full"
                          dangerouslySetInnerHTML={{ __html: entry.previewSvg }}
                        />
                      )}

                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#0E100F]/90 text-[#B1FA63] border border-[#B1FA63]/40">
                          After · AI Laser CAD
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2 py-1 rounded-full bg-[#0E100F]/85 text-white border border-white/15">
                          Kerf {demo.kerfMm}mm
                        </span>
                      </div>

                      {/* Layer Pills */}
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-center gap-1.5">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0E100F]/85 text-[#fca5a5] border border-[#ef4444]/40">
                          CUT ({entry?.result?.cutPaths?.length ?? 0})
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0E100F]/85 text-[#93c5fd] border border-[#3b82f6]/40">
                          SCORE ({entry?.result?.scorePaths?.length ?? 0})
                        </span>
                        {demo.includeEngrave && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0E100F]/85 text-gray-200 border border-white/25">
                            ENGRAVE ({entry?.result?.engravePaths?.length ?? 0})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 bg-[#121513] border-t border-white/10">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-base font-black text-[#FFFCE1] font-[Outfit] truncate">
                          {demo.title}
                        </h3>
                        <span className="text-[10px] font-mono text-[#B1FA63] whitespace-nowrap ml-2">
                          {entry?.result?.stats
                            ? `-${entry.result.stats.reductionPct}% nodes`
                            : "Ready"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => handleDownload(e, demo, "svg")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/15 text-[#FFFCE1] text-[11px] font-mono font-bold border border-white/10 cursor-pointer"
                          >
                            <Download size={11} />
                            <span>SVG</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDownload(e, demo, "dxf")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#B1FA63]/15 hover:bg-[#B1FA63]/25 text-[#B1FA63] text-[11px] font-mono font-bold border border-[#B1FA63]/30 cursor-pointer"
                          >
                            <Download size={11} />
                            <span>DXF</span>
                          </button>
                        </div>

                        <span className="text-[11px] font-mono text-[#9AA5B6] inline-flex items-center gap-1">
                          <RotateCw size={11} />
                          <span>Flip Back</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom CTA to launch the full AI Photo-to-Laser CAD Studio */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/tools/photo-to-svg"
            onClick={() =>
              trackEvent("before_after_try_tool_click", { target: "/tools/photo-to-svg" })
            }
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#FE7733] hover:bg-[#FF8B4D] text-[#0E100F] font-bold text-sm font-[Outfit] shadow-[0_0_28px_rgba(254,119,51,0.3)] transition-all"
          >
            <Wand2 size={15} />
            <span>Convert Your Own Photo with AI (SVG + DXF)</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
