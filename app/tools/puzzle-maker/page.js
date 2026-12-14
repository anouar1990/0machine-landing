"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Puzzle,
  Download,
  Shuffle,
  Upload,
  X,
  Check,
  ArrowRight,
  Sliders,
  ShieldCheck,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AppLink from "../../components/AppLink";
import BeforeAfterSlider from "../../components/tools/BeforeAfterSlider";
import { generateDxfString, triggerDownload } from "../../lib/cad-export";
import {
  generatePuzzleGeometry,
  buildPuzzleSvg,
  buildPuzzleDxfData,
} from "../../lib/puzzle-generator";

const PRESETS = [
  { id: "kids", label: "4×3 Kids (12)", w: 200, h: 150, cols: 4, rows: 3 },
  { id: "gift", label: "6×5 Desk (30)", w: 240, h: 180, cols: 6, rows: 5 },
  { id: "a4", label: "10×8 Gift (80)", w: 280, h: 210, cols: 10, rows: 8 },
  { id: "challenge", label: "20×15 (300)", w: 400, h: 300, cols: 20, rows: 15 },
  { id: "max", label: "30×30 (900)", w: 450, h: 450, cols: 30, rows: 30 },
];

export default function PuzzleMakerPage() {
  const [widthMm, setWidthMm] = useState(240);
  const [heightMm, setHeightMm] = useState(180);
  const [cols, setCols] = useState(6);
  const [rows, setRows] = useState(5);
  const [cornerRadiusMm, setCornerRadiusMm] = useState(6);
  const [tabSizePct, setTabSizePct] = useState(22);
  const [jitterPct, setJitterPct] = useState(6);
  const [seed, setSeed] = useState(101);
  const [frameMarginMm, setFrameMarginMm] = useState(0);

  const [photoOverlayUrl, setPhotoOverlayUrl] = useState(null);
  const [photoOpacity, setPhotoOpacity] = useState(45);
  const [stageBg, setStageBg] = useState("cad"); // "cad" | "birch"
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);

  const geom = useMemo(
    () =>
      generatePuzzleGeometry({
        widthMm,
        heightMm,
        cols,
        rows,
        cornerRadiusMm,
        tabSizePct,
        jitterPct,
        seed,
        frameMarginMm,
      }),
    [widthMm, heightMm, cols, rows, cornerRadiusMm, tabSizePct, jitterPct, seed, frameMarginMm]
  );

  const applyPreset = (p) => {
    setWidthMm(p.w);
    setHeightMm(p.h);
    setCols(p.cols);
    setRows(p.rows);
  };

  const handlePhotoUpload = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    if (photoOverlayUrl) URL.revokeObjectURL(photoOverlayUrl);
    setPhotoOverlayUrl(URL.createObjectURL(file));
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleDownloadSvg = () => {
    const svg = buildPuzzleSvg(geom);
    triggerDownload(
      `0machine-puzzle-${geom.cols}x${geom.rows}-${geom.puzzleWidthMm}x${geom.puzzleHeightMm}mm.svg`,
      svg,
      "image/svg+xml"
    );
    showToast(`LightBurn SVG (${geom.pieceCount} pieces) downloaded!`);
  };

  const handleDownloadDxf = () => {
    const dxfData = buildPuzzleDxfData(geom);
    const dxf = generateDxfString(dxfData);
    triggerDownload(
      `0machine-puzzle-${geom.cols}x${geom.rows}-${geom.puzzleWidthMm}x${geom.puzzleHeightMm}mm.dxf`,
      dxf,
      "application/dxf"
    );
    showToast(`AutoCAD R12 DXF (${geom.pieceCount} pieces) downloaded!`);
  };

  const strokeWidth = Math.max(0.45, Math.min(1.4, Math.max(geom.totalWidthMm, geom.totalHeightMm) * 0.0032));

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#09090B] text-zinc-200 pt-28 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Header */}
          <div className="mb-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-white/[0.08] pb-6">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733] mb-2">
                <Puzzle size={13} />
                <span>Parametric Laser Cut Engine · Zero Sign-Up</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black font-[Outfit] text-[#FAFAFA] tracking-tight">
                Jigsaw Puzzle <span className="text-[#FE7733]">Maker</span>
              </h1>
              <p className="mt-2 text-sm sm:text-base text-zinc-400 max-w-2xl">
                Build custom laser-cut puzzles up to 900 pieces (30×30) with continuous single-pass shared cut lines — zero double-burned edges. Export 1:1 mm LightBurn SVG &amp; AutoCAD DXF.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#131316] px-3 py-1.5 text-zinc-200">
                <ShieldCheck size={13} className="text-[#FE7733]" />
                <span>Single-Line Shared Cuts (Zero Double-Burn)</span>
              </span>
              <span className="rounded-lg border border-white/[0.1] bg-[#131316] px-3 py-1.5 text-[#FE7733]">
                {geom.pieceCount} Pieces
              </span>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Sidebar Controls */}
            <aside className="lg:col-span-4 space-y-5 rounded-2xl border border-white/[0.1] bg-[#131316] p-5">
              {/* Quick Presets */}
              <div>
                <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  1. Quick Grid Presets
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => {
                    const active = cols === p.cols && rows === p.rows;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p)}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                          active
                            ? "border-[#FE7733] bg-[#FE7733] text-[#09090B] font-bold"
                            : "border-white/[0.08] bg-[#0E0E12] text-zinc-300 hover:border-white/25"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dimensions & Piece Grid */}
              <div className="space-y-3 border-t border-white/[0.08] pt-4 text-xs">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Sliders size={12} />
                  <span>2. Dimensions &amp; Grid</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-zinc-400 mb-1">Width (mm)</span>
                    <input
                      type="number"
                      min={50}
                      max={600}
                      value={widthMm}
                      onChange={(e) => setWidthMm(Number(e.target.value) || 50)}
                      className="w-full rounded-lg border border-white/[0.12] bg-[#0E0E12] px-3 py-2 font-mono text-sm text-white focus:border-[#FE7733] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-zinc-400 mb-1">Height (mm)</span>
                    <input
                      type="number"
                      min={50}
                      max={600}
                      value={heightMm}
                      onChange={(e) => setHeightMm(Number(e.target.value) || 50)}
                      className="w-full rounded-lg border border-white/[0.12] bg-[#0E0E12] px-3 py-2 font-mono text-sm text-white focus:border-[#FE7733] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Columns</span>
                      <span className="font-mono text-[#FE7733]">{cols}</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={30}
                      value={cols}
                      onChange={(e) => setCols(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Rows</span>
                      <span className="font-mono text-[#FE7733]">{rows}</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={30}
                      value={rows}
                      onChange={(e) => setRows(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                </div>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Corner Radius</span>
                    <span className="font-mono text-[#FE7733]">{cornerRadiusMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={cornerRadiusMm}
                    onChange={(e) => setCornerRadiusMm(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Interlocking Tab Size</span>
                    <span className="font-mono text-[#FE7733]">{tabSizePct}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={30}
                    step={1}
                    value={tabSizePct}
                    onChange={(e) => setTabSizePct(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Organic Variation (Jitter)</span>
                    <span className="font-mono text-[#FE7733]">{jitterPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={jitterPct}
                    onChange={(e) => setJitterPct(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Optional Outer Tray Frame</span>
                    <span className="font-mono text-[#FE7733]">
                      {frameMarginMm === 0 ? "Off" : `${frameMarginMm} mm`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    step={5}
                    value={frameMarginMm}
                    onChange={(e) => setFrameMarginMm(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <div className="flex items-center gap-2 pt-1">
                  <div className="flex-1 rounded-lg border border-white/[0.1] bg-[#0E0E12] px-3 py-2 flex items-center justify-between">
                    <span className="text-zinc-400">Seed</span>
                    <span className="font-mono text-white">{seed}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSeed((s) => s + 17)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0E0E12] hover:border-[#FE7733] px-3.5 py-2 font-semibold text-zinc-200 transition-colors"
                  >
                    <Shuffle size={13} className="text-[#FE7733]" />
                    <span>Randomize Tabs</span>
                  </button>
                </div>
              </div>

              {/* Optional Photo Overlay */}
              <div className="border-t border-white/[0.08] pt-4 text-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    3. Optional Photo Alignment
                  </span>
                  {photoOverlayUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(photoOverlayUrl);
                        setPhotoOverlayUrl(null);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white"
                    >
                      <X size={12} />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                {!photoOverlayUrl ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full rounded-xl border border-dashed border-white/[0.16] bg-[#0E0E12] hover:border-[#FE7733] px-3 py-2.5 text-center text-zinc-300 transition-colors"
                  >
                    <Upload size={13} className="inline mr-1.5 text-[#FE7733]" />
                    <span>Overlay Artwork to Preview Cuts</span>
                  </button>
                ) : (
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Artwork Opacity</span>
                      <span className="font-mono text-zinc-400">{photoOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={photoOpacity}
                      onChange={(e) => setPhotoOpacity(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                />
              </div>

              {/* Exports */}
              <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FE7733] hover:bg-[#E56625] px-4 py-3 text-xs sm:text-sm font-bold text-[#09090B] transition-colors"
                >
                  <Download size={16} />
                  <span>Download LightBurn SVG (1:1 mm)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDxf}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-[#0E0E12] hover:border-[#FE7733] px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Download size={15} />
                  <span>Download AutoCAD R12 DXF (1:1 mm)</span>
                </button>
                {toast && (
                  <div className="flex items-center justify-center gap-1.5 rounded-lg bg-[#FE7733]/15 border border-[#FE7733]/40 px-3 py-2 text-xs font-medium text-[#FE7733]">
                    <Check size={14} />
                    <span>{toast}</span>
                  </div>
                )}
              </div>
            </aside>

            {/* Preview Canvas */}
            <div className="lg:col-span-8 rounded-2xl border border-white/[0.1] bg-[#131316] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="rounded-md bg-[#0E0E12] border border-white/[0.08] px-2.5 py-1 text-zinc-300">
                    Sheet: {geom.totalWidthMm} × {geom.totalHeightMm} mm
                  </span>
                  <span className="rounded-md bg-[#0E0E12] border border-white/[0.08] px-2.5 py-1 text-zinc-300">
                    Avg Piece: {geom.cellWidthMm} × {geom.cellHeightMm} mm
                  </span>
                  <span className="rounded-md bg-[#0E0E12] border border-white/[0.08] px-2.5 py-1 text-[#FE7733]">
                    Cut Path: {(geom.totalCutLengthMm / 1000).toFixed(2)} m
                  </span>
                </div>

                <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#0E0E12] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setStageBg("cad")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      stageBg === "cad" ? "bg-[#FE7733] text-[#09090B]" : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    CAD Blueprint
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageBg("birch")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      stageBg === "birch" ? "bg-[#FE7733] text-[#09090B]" : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Baltic Birch
                  </button>
                </div>
              </div>

              <div
                className={`rounded-xl border border-white/[0.08] p-4 sm:p-8 flex items-center justify-center min-h-[400px] sm:min-h-[540px] transition-colors ${
                  stageBg === "birch" ? "bg-[#DEC397]" : "bg-[#09090B]"
                }`}
              >
                <svg
                  viewBox={`0 0 ${geom.totalWidthMm} ${geom.totalHeightMm}`}
                  className="w-full h-auto max-h-[540px]"
                  aria-label={`${geom.cols} by ${geom.rows} laser jigsaw puzzle cut vector preview`}
                >
                  {photoOverlayUrl && (
                    <image
                      href={photoOverlayUrl}
                      x={geom.marginMm}
                      y={geom.marginMm}
                      width={geom.puzzleWidthMm}
                      height={geom.puzzleHeightMm}
                      preserveAspectRatio="xMidYMid slice"
                      opacity={photoOpacity / 100}
                    />
                  )}

                  {geom.outerFramePath && (
                    <path
                      d={geom.outerFramePath}
                      fill="none"
                      stroke={stageBg === "birch" ? "#1D4ED8" : "#3B82F6"}
                      strokeWidth={strokeWidth}
                    />
                  )}

                  <path
                    d={geom.innerBorderPath}
                    fill="none"
                    stroke={stageBg === "birch" ? "#B91C1C" : "#EF4444"}
                    strokeWidth={strokeWidth * 1.15}
                  />

                  <g
                    fill="none"
                    stroke={stageBg === "birch" ? "#7C2D12" : "#FE7733"}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                  >
                    {geom.horizontalSvgPaths.map((d, i) => (
                      <path key={`h-${i}`} d={d} />
                    ))}
                    {geom.verticalSvgPaths.map((d, i) => (
                      <path key={`v-${i}`} d={d} />
                    ))}
                  </g>
                </svg>
              </div>

              <p className="mt-4 text-xs text-zinc-500">
                Every interior row and column is exported as one continuous polyline (no duplicated overlapping segments), saving laser head travel time and preventing charred corners.
              </p>
            </div>
          </div>

          {/* Black & White Before / After Showcase */}
          <section className="mt-12 rounded-2xl border border-white/[0.1] bg-[#131316] p-6 sm:p-8">
            <div className="grid lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733]">
                  BLACK &amp; WHITE BEFORE / AFTER
                </span>
                <h2 className="text-2xl font-bold font-[Outfit] text-white">
                  Flat Artwork → Single-Line Interlocking Cut Grid
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Compare the original monochrome mountain scene against single-pass jigsaw cut paths that interlock cleanly without double-burning piece seams.
                </p>
              </div>
              <div className="lg:col-span-7">
                <BeforeAfterSlider
                  beforeSrc="/assets/tools-compare/puzzle-before.webp"
                  afterSrc="/assets/tools-compare/puzzle-after.webp"
                  beforeLabel="BEFORE · ARTWORK"
                  afterLabel="AFTER · PUZZLE CUT"
                  alt="Jigsaw Puzzle Maker black and white before and after"
                />
              </div>
            </div>
          </section>

          {/* Ecosystem CTA */}
          <div className="mt-12 rounded-2xl border border-white/[0.1] bg-[#131316] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733]">
                0MACHINE LASER WORKSHOP OS
              </span>
              <h2 className="text-xl sm:text-2xl font-bold font-[Outfit] text-white mt-1">
                Need to nest multiple puzzle batches on 8×4 plywood sheets?
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Use True-Shape Nesting, calculate plywood + cutting cost per unit, and manage client orders inside 0Machine.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/tools"
                className="rounded-xl border border-white/[0.12] bg-[#0E0E12] hover:border-white/30 px-4 py-2.5 text-xs font-semibold text-zinc-200"
              >
                All Free CAD Tools
              </Link>
              <AppLink
                queryParams={{ mode: "signup" }}
                trackSignupStart
                signupSource="tool_puzzle_cta"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FE7733] hover:bg-[#E56625] px-5 py-2.5 text-xs font-bold text-[#09090B]"
              >
                <span>Start Free Workspace</span>
                <ArrowRight size={14} />
              </AppLink>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
