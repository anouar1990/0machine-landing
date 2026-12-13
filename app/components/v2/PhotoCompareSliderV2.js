"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, MoveHorizontal, Wand2 } from "lucide-react";
import { trackEvent } from "../../lib/analytics";

const COMPARE_PRESETS = [
  {
    id: "lion",
    label: "Wildlife Lion",
    material: "Baltic Birch 3mm · 300mm",
    beforeSrc: "/assets/demos/lion-source.webp",
    afterSrc: "/assets/demos/lion-stencil.webp",
    specs: "CUT + SCORE · Kerf 0.15 mm · SVG & R12 DXF",
  },
  {
    id: "car",
    label: "Classic Coupe",
    material: "Mild Steel 2mm · 320mm",
    beforeSrc: "/assets/demos/car-source.webp",
    afterSrc: "/assets/demos/car-stencil.webp",
    specs: "Metal Wall Art Silhouette · Closed Polylines",
  },
  {
    id: "portrait",
    label: "Couple Portrait",
    material: "Walnut / Birch · 220mm",
    beforeSrc: "/assets/demos/portrait-source.webp",
    afterSrc: "/assets/demos/portrait-stencil.webp",
    specs: "Single-Line Engraving + Border Cut",
  },
];

export default function PhotoCompareSliderV2() {
  const [activeId, setActiveId] = useState("lion");
  const [sliderPct, setSliderPct] = useState(52);

  const activePreset =
    COMPARE_PRESETS.find((p) => p.id === activeId) || COMPARE_PRESETS[0];

  return (
    <section
      id="before-after-demo"
      className="relative py-16 sm:py-24 bg-[#0B0D0C] border-b border-white/[0.08] overflow-hidden scroll-mt-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/4 -translate-y-1/2 w-[480px] h-[360px] rounded-full bg-[#B1FA63]/8 blur-[130px]"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy & Preset Controls */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FE7733]/10 border border-[#FE7733]/30 text-[#FE7733] text-[11px] font-mono font-bold uppercase tracking-widest">
              <Wand2 size={13} aria-hidden="true" />
              <span>Photo → Laser Pipeline</span>
            </div>

            <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.025em] leading-[1.08]">
              Upload Any Photo.{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FE7733] to-[#B1FA63]">
                Get Clean Cut Paths.
              </span>
            </h2>

            <p className="text-sm sm:text-base text-[#AAB4C4] leading-relaxed">
              Our 2-stage pipeline strips messy lighting and backgrounds into clean monochrome laser stencil art, then extracts layered CUT, SCORE, and ENGRAVE vectors ready for your laser bed.
            </p>

            {/* Preset Switcher */}
            <div className="space-y-2.5">
              <div className="text-xs font-mono uppercase tracking-wider text-[#9AA5B6]">
                Inspect Verified Sample Output:
              </div>
              <div className="flex flex-wrap gap-2">
                {COMPARE_PRESETS.map((preset) => {
                  const selected = preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setActiveId(preset.id)}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold font-[Outfit] transition-all cursor-pointer ${
                        selected
                          ? "bg-[#B1FA63] text-[#0E100F]"
                          : "bg-white/[0.05] text-[#FFFCE1] border border-white/12 hover:border-[#B1FA63]/50"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#141513] p-4 space-y-1">
              <div className="text-xs font-bold text-[#FFFCE1]">
                {activePreset.material}
              </div>
              <div className="text-xs font-mono text-[#B1FA63]">
                {activePreset.specs}
              </div>
            </div>

            <Link
              href="/tools/photo-to-svg"
              onClick={() =>
                trackEvent("photo_to_svg_cta_click", {
                  source: "v2_compare_slider",
                  preset: activePreset.id,
                })
              }
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-full bg-[#FE7733] hover:bg-[#FF8B4D] text-[#0E100F] font-extrabold text-sm font-[Outfit] shadow-[0_0_28px_rgba(254,119,51,0.35)] transition-all"
            >
              <span>Try Photo-to-Laser Converter</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {/* Right Draggable Before / After Visual Comparison */}
          <div className="lg:col-span-7">
            <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#141513] shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
              <div className="relative aspect-[4/3] w-full overflow-hidden select-none bg-[#0D0F0E]">
                {/* Right Side (After: Laser Stencil Artwork) */}
                <img
                  src={activePreset.afterSrc}
                  alt={`${activePreset.label} clean monochrome laser stencil output`}
                  className="absolute inset-0 w-full h-full object-cover"
                />

                {/* Left Clipped Side (Before: Original Photo) */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                >
                  <img
                    src={activePreset.beforeSrc}
                    alt={`${activePreset.label} original studio source photograph`}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Vertical Divider Handle */}
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-0.5 bg-[#B1FA63] shadow-[0_0_16px_rgba(177,250,99,0.8)] pointer-events-none"
                  style={{ left: `${sliderPct}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#0E100F] border-2 border-[#B1FA63] flex items-center justify-center shadow-lg">
                    <MoveHorizontal size={16} className="text-[#B1FA63]" />
                  </div>
                </div>

                {/* Corner Labels */}
                <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#090B0A]/85 border border-white/15 text-[11px] font-mono font-bold text-[#FFFCE1]">
                  BEFORE · SOURCE PHOTO
                </span>
                <span className="absolute top-3.5 right-3.5 px-3 py-1 rounded-full bg-[#B1FA63]/90 text-[11px] font-mono font-extrabold text-[#0E100F]">
                  AFTER · LASER VECTORS
                </span>

                {/* Native Accessible Range Overlay for Mouse + Touch + Keyboard */}
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={sliderPct}
                  onChange={(e) => setSliderPct(Number(e.target.value))}
                  aria-label={`Compare original photo and laser vector stencil for ${activePreset.label}`}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
                />
              </div>

              <div className="px-4 sm:px-5 py-3 bg-[#101311] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#AAB4C4] font-medium">
                  Drag slider left or right to inspect edge fidelity
                </span>
                <span className="font-mono text-[#FE7733] font-bold">
                  {sliderPct}% Source / {100 - sliderPct}% Vector
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
