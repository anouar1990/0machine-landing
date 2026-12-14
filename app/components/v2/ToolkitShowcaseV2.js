"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import BeforeAfterSlider from "../tools/BeforeAfterSlider";
import { trackEvent } from "../../lib/analytics";

const GRID_TOOLS = [
  {
    id: "halftone-generator",
    tag: "LASER ENGRAVING",
    title: "Laser Halftone Generator",
    desc: "Convert portraits into halftone dots, squares, diamonds, lines & crosshatch for wood or anodized metal.",
    beforeSrc: "/assets/tools-compare/halftone-before.webp",
    afterSrc: "/assets/tools-compare/halftone-after.webp",
    beforeLabel: "SOURCE B&W",
    afterLabel: "HALFTONE",
    href: "/tools/halftone-generator",
  },
  {
    id: "depth-map",
    tag: "2.5D FIBER & CNC",
    title: "Depth Map & 3D Relief",
    desc: "Generate smooth grayscale heightmaps with live Three.js 3D relief shading, edge boost & coin bevels.",
    beforeSrc: "/assets/tools-compare/depth-map-before.webp",
    afterSrc: "/assets/tools-compare/depth-map-after.webp",
    beforeLabel: "MEDALLION",
    afterLabel: "DEPTH MAP",
    href: "/tools/depth-map",
  },
  {
    id: "puzzle-maker",
    tag: "ZERO DOUBLE-BURN",
    title: "Jigsaw Puzzle Maker",
    desc: "Create 2×2 up to 30×30 (900-piece) interlocking puzzles with continuous single-line interior cut paths.",
    beforeSrc: "/assets/tools-compare/puzzle-before.webp",
    afterSrc: "/assets/tools-compare/puzzle-after.webp",
    beforeLabel: "ARTWORK",
    afterLabel: "PUZZLE CUT",
    href: "/tools/puzzle-maker",
  },
  {
    id: "family-crossword",
    tag: "ETSY WALL SIGN CAD",
    title: "Family Crossword Generator",
    desc: "Auto-solve intersecting Scrabble-style family name tiles with optional points, bevel score & backing plate.",
    beforeSrc: "/assets/tools-compare/crossword-before.webp",
    afterSrc: "/assets/tools-compare/crossword-after.webp",
    beforeLabel: "LOOSE TILES",
    afterLabel: "CROSSWORD",
    href: "/tools/family-crossword",
  },
  {
    id: "photo-to-svg",
    tag: "VECTOR TRACE",
    title: "Photo → Laser SVG",
    desc: "Turn portraits, pets, cars, or sketches into closed LightBurn C00 cut paths & score lines.",
    beforeSrc: "/assets/tools-compare/photo-to-svg-before.webp",
    afterSrc: "/assets/tools-compare/photo-to-svg-after.webp",
    beforeLabel: "B&W PHOTO",
    afterLabel: "SVG STENCIL",
    href: "/tools/photo-to-svg",
  },
  {
    id: "image-to-dxf",
    tag: "AUTOCAD R12",
    title: "Image → CAD DXF",
    desc: "Export closed millimeter-scaled AutoCAD R12 DXF polylines for CO2 lasers, plasma tables & CNC routers.",
    beforeSrc: "/assets/tools-compare/image-to-dxf-before.webp",
    afterSrc: "/assets/tools-compare/image-to-dxf-after.webp",
    beforeLabel: "RASTER",
    afterLabel: "DXF PATHS",
    href: "/tools/image-to-dxf",
  },
  {
    id: "birdhouse-cad",
    tag: "PARAMETRIC 3D",
    title: "3D Birdhouse CAD",
    desc: "Set material thickness and roof pitch to export snap-fit 9-part wooden birdhouse SVG & DXF plans.",
    beforeSrc: "/assets/tools-compare/birdhouse-before.webp",
    afterSrc: "/assets/tools-compare/birdhouse-after.webp",
    beforeLabel: "9-PART CAD",
    afterLabel: "3D HOUSE",
    href: "/tools/birdhouse-generator",
  },
  {
    id: "box-cad",
    tag: "KERF COMPENSATED",
    title: "Finger-Joint Box Generator",
    desc: "Build press-fit wooden or acrylic enclosures with exact kerf allowance (0.05–0.5 mm).",
    beforeSrc: "/assets/tools-compare/box-before.webp",
    afterSrc: "/assets/tools-compare/box-after.webp",
    beforeLabel: "2D SHEET",
    afterLabel: "ASSEMBLED",
    href: "/tools/box-generator",
  },
  {
    id: "living-hinge",
    tag: "FLEXIBLE WOOD",
    title: "Living Hinge Patterner",
    desc: "Generate bendable lattice kerf cuts for curved lamp shades, notebook spines & curved lids.",
    beforeSrc: "/assets/tools-compare/living-hinge-before.webp",
    afterSrc: "/assets/tools-compare/living-hinge-after.webp",
    beforeLabel: "FLAT SLITS",
    afterLabel: "90° BEND",
    href: "/tools/living-hinge",
  },
  {
    id: "power-matrix",
    tag: "CALIBRATION",
    title: "Power & Speed Test Grid",
    desc: "Create custom speed/power test grids and kerf slits before risking expensive plywood or acrylic.",
    beforeSrc: "/assets/tools-compare/test-matrix-before.webp",
    afterSrc: "/assets/tools-compare/test-matrix-after.webp",
    beforeLabel: "UNCALIBRATED",
    afterLabel: "TEST GRID",
    href: "/tools/test-matrix",
  },
  {
    id: "nesting-engine",
    tag: "SCRAP REDUCTION",
    title: "True-Shape Sheet Nesting",
    desc: "Estimate parts per sheet, rotational packing efficiency, scrap yield % & material costs instantly.",
    beforeSrc: "/assets/tools-compare/nesting-before.webp",
    afterSrc: "/assets/tools-compare/nesting-after.webp",
    beforeLabel: "SCATTERED",
    afterLabel: "NESTED",
    href: "/tools/nesting",
  },
  {
    id: "cost-calculator",
    tag: "PRICING ENGINE",
    title: "Job Cost & Quote Calculator",
    desc: "Calculate real sheet area cost, laser runtime, consumables, electricity & retail profit margin in seconds.",
    beforeSrc: "/assets/tools-compare/calculator-before.webp",
    afterSrc: "/assets/tools-compare/calculator-after.webp",
    beforeLabel: "GUESSWORK",
    afterLabel: "PRO QUOTE",
    href: "/calculator",
  },
];

const FEATURED_AI_TOOL = {
  id: "ai-vector-studio",
  tag: "TEXT TO VECTOR",
  title: "AI Laser Vector Studio",
  desc: "Turn ideas into clean closed CUT (#EF4444) and ENGRAVE (#000000) LightBurn vectors in seconds.",
  beforeSrc: "/assets/tools-compare/laser-ai-before.webp",
  afterSrc: "/assets/tools-compare/laser-ai-after.webp",
  beforeLabel: "SKETCH",
  afterLabel: "SVG VECTOR",
  href: "#laser-ai",
};

export default function ToolkitShowcaseV2() {
  return (
    <section
      id="workshop-os"
      className="relative py-14 sm:py-20 bg-[#0E0E11] border-b border-white/[0.08] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-9">
          <div>
            <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
              13 Free Laser &amp; CNC Utilities
            </span>
            <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FAFAFA] tracking-[-0.025em] mt-2">
              13 Free Laser &amp; CNC Tools. Built Right Into Your Browser.
            </h2>
            <p className="text-sm sm:text-base text-[#A1A1AA] max-w-2xl mt-2">
              Drag any black-and-white Before / After preview below to inspect real inputs vs. cut-ready SVG, DXF, and BMP outputs — zero sign-up required.
            </p>
          </div>

          <Link
            href="/tools"
            onClick={() => trackEvent("v2_toolkit_all_tools_click", {})}
            className="hidden md:inline-flex items-center gap-1.5 text-sm font-semibold font-[Outfit] text-zinc-300 hover:text-[#FE7733] transition-colors shrink-0"
          >
            <span>Open tools directory</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        {/* Single Unified Compact 4x3 Grid + Slim Featured Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {GRID_TOOLS.map((card) => (
            <article
              key={card.id}
              className="rounded-xl border border-white/[0.08] hover:border-white/[0.2] bg-[#131316] p-2.5 flex flex-col transition-colors"
            >
              {/* Small Interactive Before / After Slider */}
              <BeforeAfterSlider
                beforeSrc={card.beforeSrc}
                afterSrc={card.afterSrc}
                beforeLabel={card.beforeLabel}
                afterLabel={card.afterLabel}
                alt={card.title}
                aspectClass="aspect-[16/10]"
                compact
              />

              <Link
                href={card.href}
                onClick={() => trackEvent("v2_toolkit_card_click", { card: card.id })}
                className="group mt-2.5 px-1 pb-1 flex-1 flex flex-col focus:outline-none"
              >
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                  {card.tag}
                </span>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold font-[Outfit] text-[#FAFAFA] group-hover:text-[#FE7733] transition-colors">
                    {card.title}
                  </h3>
                  <ArrowUpRight
                    size={14}
                    aria-hidden="true"
                    className="text-zinc-500 group-hover:text-[#FE7733] transition-colors shrink-0"
                  />
                </div>
                <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed line-clamp-2">
                  {card.desc}
                </p>
              </Link>
            </article>
          ))}

          {/* 13th Tool: Slim Horizontal Row */}
          <article className="sm:col-span-2 lg:col-span-4 rounded-xl border border-white/[0.08] hover:border-white/[0.2] bg-[#131316] p-2.5 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors">
            <div className="w-full sm:w-56 shrink-0">
              <BeforeAfterSlider
                beforeSrc={FEATURED_AI_TOOL.beforeSrc}
                afterSrc={FEATURED_AI_TOOL.afterSrc}
                beforeLabel={FEATURED_AI_TOOL.beforeLabel}
                afterLabel={FEATURED_AI_TOOL.afterLabel}
                alt={FEATURED_AI_TOOL.title}
                aspectClass="aspect-[16/10]"
                compact
              />
            </div>

            <a
              href={FEATURED_AI_TOOL.href}
              onClick={() =>
                trackEvent("v2_toolkit_card_click", { card: FEATURED_AI_TOOL.id })
              }
              className="group flex-1 px-1 py-1 flex items-center justify-between gap-4 focus:outline-none"
            >
              <div className="min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                  {FEATURED_AI_TOOL.tag}
                </span>
                <h3 className="text-sm sm:text-base font-bold font-[Outfit] text-[#FAFAFA] group-hover:text-[#FE7733] transition-colors mt-0.5">
                  {FEATURED_AI_TOOL.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1 leading-relaxed max-w-2xl">
                  {FEATURED_AI_TOOL.desc}
                </p>
              </div>
              <ArrowUpRight
                size={16}
                aria-hidden="true"
                className="text-zinc-500 group-hover:text-[#FE7733] transition-colors shrink-0 mr-1"
              />
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}
