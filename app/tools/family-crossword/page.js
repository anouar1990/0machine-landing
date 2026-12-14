"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Grid2x2,
  Download,
  Shuffle,
  Check,
  AlertTriangle,
  ArrowRight,
  Sliders,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AppLink from "../../components/AppLink";
import BeforeAfterSlider from "../../components/tools/BeforeAfterSlider";
import { generateDxfString, triggerDownload } from "../../lib/cad-export";
import {
  solveFamilyCrossword,
  computeCrosswordDimensions,
  buildCrosswordSvg,
  buildCrosswordDxfData,
} from "../../lib/crossword-solver";

const PRESETS = [
  {
    id: "family6",
    label: "Family of 6",
    names: "MICHAEL\nSARAH\nOLIVIA\nLUCAS\nEMMA\nHANNAH",
  },
  {
    id: "wedding",
    label: "Wedding Sign",
    names: "DANIEL\nCLAIRE\nFOREVER\nALWAYS\nFAMILY\nHOME",
  },
  {
    id: "grandparents",
    label: "Grandparents",
    names: "GRANDMA\nGRANDPA\nSOPHIE\nMASON\nCHLOE\nNOAH\nLEO",
  },
];

const PREVIEW_THEMES = {
  birch: {
    label: "Baltic Birch",
    stageBg: "#18181B",
    plateFill: "#B69162",
    tileFill: "#E8CFA8",
    tileStroke: "#8B5A2B",
    scoreStroke: "#B08959",
    letterFill: "#1F140A",
  },
  walnut: {
    label: "Walnut",
    stageBg: "#111114",
    plateFill: "#3B281B",
    tileFill: "#6A472F",
    tileStroke: "#2A1B11",
    scoreStroke: "#8B6347",
    letterFill: "#F5E4CE",
  },
  cad: {
    label: "LightBurn CAD",
    stageBg: "#09090B",
    plateFill: "none",
    tileFill: "#131316",
    tileStroke: "#EF4444",
    scoreStroke: "#3B82F6",
    letterFill: "#FAFAFA",
  },
};

export default function FamilyCrosswordPage() {
  const [namesText, setNamesText] = useState(PRESETS[0].names);
  const [seed, setSeed] = useState(1);

  const [tileSizeMm, setTileSizeMm] = useState(35);
  const [gapMm, setGapMm] = useState(1);
  const [cornerRadiusMm, setCornerRadiusMm] = useState(3);
  const [showPoints, setShowPoints] = useState(true);
  const [showInnerScore, setShowInnerScore] = useState(true);
  const [showBackingPlate, setShowBackingPlate] = useState(false);
  const [backingMarginMm, setBackingMarginMm] = useState(6);
  const [themeId, setThemeId] = useState("birch");
  const [toast, setToast] = useState(null);

  const layout = useMemo(() => solveFamilyCrossword(namesText, seed), [namesText, seed]);

  const dims = useMemo(
    () =>
      computeCrosswordDimensions(layout, {
        tileSizeMm,
        gapMm,
        showBackingPlate,
        backingMarginMm,
      }),
    [layout, tileSizeMm, gapMm, showBackingPlate, backingMarginMm]
  );

  const theme = PREVIEW_THEMES[themeId] || PREVIEW_THEMES.birch;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleDownloadSvg = () => {
    if (layout.cells.length === 0) return;
    const svg = buildCrosswordSvg(layout, {
      tileSizeMm,
      gapMm,
      cornerRadiusMm,
      showPoints,
      showInnerScore,
      showBackingPlate,
      backingMarginMm,
    });
    triggerDownload(
      `0machine-family-crossword-${dims.totalWidthMm}x${dims.totalHeightMm}mm.svg`,
      svg,
      "image/svg+xml"
    );
    showToast(`LightBurn SVG (${layout.cells.length} tiles) downloaded!`);
  };

  const handleDownloadDxf = () => {
    if (layout.cells.length === 0) return;
    const dxfData = buildCrosswordDxfData(layout, {
      tileSizeMm,
      gapMm,
      cornerRadiusMm,
      showPoints,
      showInnerScore,
      showBackingPlate,
      backingMarginMm,
    });
    const dxf = generateDxfString(dxfData);
    triggerDownload(
      `0machine-family-crossword-${dims.totalWidthMm}x${dims.totalHeightMm}mm.dxf`,
      dxf,
      "application/dxf"
    );
    showToast(`AutoCAD R12 DXF (${layout.cells.length} tiles) downloaded!`);
  };

  const bevelInset = 2.0;
  const r = Math.min(cornerRadiusMm, tileSizeMm * 0.28);
  const bevelRadius = Math.max(0, r - 0.8);

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#09090B] text-zinc-200 pt-28 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Header */}
          <div className="mb-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-white/[0.08] pb-6">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733] mb-2">
                <Grid2x2 size={13} />
                <span>Personalized Wall Sign CAD · Zero Sign-Up</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black font-[Outfit] text-[#FAFAFA] tracking-tight">
                Family Crossword <span className="text-[#FE7733]">Generator</span>
              </h1>
              <p className="mt-2 text-sm sm:text-base text-zinc-400 max-w-2xl">
                Automatically arrange family names into a valid intersecting tile crossword with optional point values, score bevels, and 1:1 mm LightBurn SVG + AutoCAD DXF files.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-lg border border-white/[0.1] bg-[#131316] px-3 py-1.5 text-zinc-300">
                {layout.cells.length} Tiles · {layout.intersections} Intersections
              </span>
              <span className="rounded-lg border border-white/[0.1] bg-[#131316] px-3 py-1.5 text-[#FE7733]">
                {dims.totalWidthMm} × {dims.totalHeightMm} mm
              </span>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Sidebar */}
            <aside className="lg:col-span-4 space-y-5 rounded-2xl border border-white/[0.1] bg-[#131316] p-5">
              {/* Names Editor */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    1. Family Names (2–20 Words)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSeed((s) => s + 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#FE7733]/40 bg-[#FE7733]/10 px-2.5 py-1 text-[11px] font-semibold text-[#FE7733] hover:bg-[#FE7733] hover:text-[#09090B] transition-colors"
                  >
                    <Shuffle size={11} />
                    <span>Shuffle Layout</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setNamesText(p.names)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        namesText.trim() === p.names.trim()
                          ? "border-[#FE7733] bg-[#FE7733]/15 text-[#FE7733]"
                          : "border-white/[0.08] bg-[#0E0E12] text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={5}
                  value={namesText}
                  onChange={(e) => setNamesText(e.target.value)}
                  placeholder="Enter one name per line or comma-separated..."
                  aria-label="Family names list"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0E0E12] p-3 font-mono text-xs uppercase text-white placeholder:text-zinc-500 focus:border-[#FE7733] focus:outline-none"
                />

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-400">
                    Placed:{" "}
                    <strong className="text-zinc-200">{layout.placedNames.length}</strong> names
                  </span>
                  {layout.unplacedNames.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <AlertTriangle size={12} />
                      <span>Unlinked: {layout.unplacedNames.join(", ")}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Tile & Backing Controls */}
              <div className="space-y-3 border-t border-white/[0.08] pt-4 text-xs">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Sliders size={12} />
                  <span>2. Tile Geometry &amp; Layers</span>
                </div>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Tile Size</span>
                    <span className="font-mono text-[#FE7733]">{tileSizeMm} × {tileSizeMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={60}
                    step={1}
                    value={tileSizeMm}
                    onChange={(e) => setTileSizeMm(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Tile Gap</span>
                      <span className="font-mono text-zinc-400">{gapMm.toFixed(1)} mm</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.5}
                      value={gapMm}
                      onChange={(e) => setGapMm(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Corner Radius</span>
                      <span className="font-mono text-zinc-400">{cornerRadiusMm} mm</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={0.5}
                      value={cornerRadiusMm}
                      onChange={(e) => setCornerRadiusMm(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between cursor-pointer rounded-lg border border-white/[0.08] bg-[#0E0E12] px-3 py-2">
                    <span className="text-zinc-200">Show Scrabble Point Values</span>
                    <input
                      type="checkbox"
                      checked={showPoints}
                      onChange={(e) => setShowPoints(e.target.checked)}
                      className="h-4 w-4 accent-[#FE7733]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer rounded-lg border border-white/[0.08] bg-[#0E0E12] px-3 py-2">
                    <span className="text-zinc-200">Inner Bevel Score Line (C01 Blue)</span>
                    <input
                      type="checkbox"
                      checked={showInnerScore}
                      onChange={(e) => setShowInnerScore(e.target.checked)}
                      className="h-4 w-4 accent-[#FE7733]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer rounded-lg border border-white/[0.08] bg-[#0E0E12] px-3 py-2">
                    <span className="text-zinc-200">Add Backing Wall Plate Cut</span>
                    <input
                      type="checkbox"
                      checked={showBackingPlate}
                      onChange={(e) => setShowBackingPlate(e.target.checked)}
                      className="h-4 w-4 accent-[#FE7733]"
                    />
                  </label>
                </div>

                {showBackingPlate && (
                  <label className="block pt-1">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Backing Border Margin</span>
                      <span className="font-mono text-[#FE7733]">{backingMarginMm} mm</span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={15}
                      step={1}
                      value={backingMarginMm}
                      onChange={(e) => setBackingMarginMm(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                )}
              </div>

              {/* Downloads */}
              <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  disabled={layout.cells.length === 0}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FE7733] hover:bg-[#E56625] disabled:opacity-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#09090B] transition-colors"
                >
                  <Download size={16} />
                  <span>Download LightBurn SVG (C00/C01)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDxf}
                  disabled={layout.cells.length === 0}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-[#0E0E12] hover:border-[#FE7733] disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Download size={15} />
                  <span>Download AutoCAD R12 DXF</span>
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
                    Grid: {layout.cols} × {layout.rows} cells
                  </span>
                  <span className="rounded-md bg-[#0E0E12] border border-white/[0.08] px-2.5 py-1 text-[#FE7733]">
                    Dimensions: {dims.totalWidthMm} × {dims.totalHeightMm} mm
                  </span>
                </div>

                <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#0E0E12] p-0.5 text-xs">
                  {Object.entries(PREVIEW_THEMES).map(([id, t]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setThemeId(id)}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                        themeId === id ? "bg-[#FE7733] text-[#09090B]" : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="rounded-xl border border-white/[0.08] p-4 sm:p-8 flex items-center justify-center min-h-[400px] sm:min-h-[540px]"
                style={{ backgroundColor: theme.stageBg }}
              >
                {layout.cells.length > 0 ? (
                  <svg
                    viewBox={`0 0 ${dims.totalWidthMm} ${dims.totalHeightMm}`}
                    className="w-full h-auto max-h-[540px]"
                    aria-label="Family crossword wooden tile layout preview"
                  >
                    {showBackingPlate && (
                      <rect
                        x={0}
                        y={0}
                        width={dims.totalWidthMm}
                        height={dims.totalHeightMm}
                        rx={Math.min(10, r + dims.backingMarginMm * 0.4)}
                        ry={Math.min(10, r + dims.backingMarginMm * 0.4)}
                        fill={theme.plateFill}
                        stroke={themeId === "cad" ? "#EF4444" : theme.tileStroke}
                        strokeWidth={0.5}
                      />
                    )}

                    {layout.cells.map((cell) => {
                      const x = dims.backingMarginMm + cell.col * dims.pitch;
                      const y = dims.backingMarginMm + cell.row * dims.pitch;
                      return (
                        <g key={`${cell.row}-${cell.col}`}>
                          <rect
                            x={x}
                            y={y}
                            width={tileSizeMm}
                            height={tileSizeMm}
                            rx={r}
                            ry={r}
                            fill={theme.tileFill}
                            stroke={theme.tileStroke}
                            strokeWidth={0.55}
                          />
                          {showInnerScore && (
                            <rect
                              x={x + bevelInset}
                              y={y + bevelInset}
                              width={tileSizeMm - bevelInset * 2}
                              height={tileSizeMm - bevelInset * 2}
                              rx={bevelRadius}
                              ry={bevelRadius}
                              fill="none"
                              stroke={theme.scoreStroke}
                              strokeWidth={0.35}
                              strokeDasharray={themeId === "cad" ? undefined : "1.5 1"}
                            />
                          )}
                          <text
                            x={x + tileSizeMm * 0.48}
                            y={y + tileSizeMm * 0.67}
                            textAnchor="middle"
                            fontFamily="Arial, Helvetica, sans-serif"
                            fontWeight="bold"
                            fontSize={tileSizeMm * 0.56}
                            fill={theme.letterFill}
                          >
                            {cell.letter}
                          </text>
                          {showPoints && (
                            <text
                              x={x + tileSizeMm * 0.84}
                              y={y + tileSizeMm * 0.86}
                              textAnchor="end"
                              fontFamily="Arial, Helvetica, sans-serif"
                              fontWeight="bold"
                              fontSize={tileSizeMm * 0.21}
                              fill={theme.letterFill}
                            >
                              {cell.points}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                ) : (
                  <p className="text-sm text-zinc-400">
                    Enter at least two intersecting names (A–Z) to build your crossword layout.
                  </p>
                )}
              </div>

              <p className="mt-4 text-xs text-zinc-500">
                SVG layers follow LightBurn conventions: <span className="text-[#EF4444]">CUT (#EF4444)</span> for tile perimeter, <span className="text-[#3B82F6]">SCORE (#3B82F6)</span> for inner bevel frame, and <span className="text-zinc-300">ENGRAVE (#000000)</span> for letter &amp; point fill.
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
                  Loose Letter Tiles → Solved Intersecting Wall Sign
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  See how scattered individual wooden tiles become a compact intersecting crossword wall layout ready for LightBurn cutting and letter engraving.
                </p>
              </div>
              <div className="lg:col-span-7">
                <BeforeAfterSlider
                  beforeSrc="/assets/tools-compare/crossword-before.webp"
                  afterSrc="/assets/tools-compare/crossword-after.webp"
                  beforeLabel="BEFORE · LOOSE TILES"
                  afterLabel="AFTER · CROSSWORD"
                  alt="Family Crossword Generator black and white before and after"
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
                Selling custom family tile wall signs on Etsy or locally?
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Track custom name orders, compute true wood + laser minute pricing, and batch-nest tiles on full plywood sheets in 0Machine.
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
                signupSource="tool_crossword_cta"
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
