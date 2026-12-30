"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import BeforeAfterSlider from "../components/tools/BeforeAfterSlider";
import {
  PRODUCTION_WORKSPACE_URL,
  buildWorkspaceDestinationUrl,
  resolveWorkspaceBaseUrl,
} from "../lib/workspace-url";

const EASE = "transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

const TOOL_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "cad", label: "3D & CAD" },
  { id: "engraving", label: "Engraving & trace" },
  { id: "costing", label: "Nesting & costing" },
];

const TOOLS = [
  {
    index: "01",
    featured: true,
    category: "cad",
    categoryLabel: "3D & CAD",
    title: "SnapCut 3D",
    desc: "Build cars, biplanes, sailboats, and desk caddies in 3D from 52 shared 10mm parametric parts with live kerf calibration.",
    href: "/tools/snapcut-3d",
    format: "SVG · DXF",
    action: "Launch SnapCut 3D",
    beforeSrc: "/assets/tools-compare/snapcut-before.webp",
    afterSrc: "/assets/tools-compare/snapcut-after.webp",
    beforeLabel: "2D parts",
    afterLabel: "3D model",
    specs: [
      "52 shared 10mm parametric parts",
      "Car, biplane, sailboat, and caddy blueprints",
      "Free 3D builder and kerf fit-test · Pro 1:1 export",
    ],
  },
  {
    index: "02",
    category: "costing",
    categoryLabel: "Nesting & costing",
    title: "Job Cost & Quote Calculator",
    desc: "Calculate real production costs across cutting speed, pierce time, material stock, gas, electricity, and labor margin.",
    href: "/calculator",
    format: "PDF · Quote",
    action: "Open Cost Calculator",
    beforeSrc: "/assets/tools-compare/calculator-before.webp",
    afterSrc: "/assets/tools-compare/calculator-after.webp",
    beforeLabel: "Guesswork",
    afterLabel: "Pro quote",
    specs: [
      "Machine wear and electricity rates",
      "Client-ready PDF estimates and WhatsApp share",
    ],
  },
  {
    index: "03",
    category: "cad",
    categoryLabel: "3D & CAD",
    title: "Laser Box Generator",
    desc: "Generate press-fit finger-joint boxes with live 2D preview, kerf offset, and instant LightBurn SVG or AutoCAD DXF export.",
    href: "/tools/box-generator",
    format: "SVG · DXF",
    action: "Open Box Generator",
    beforeSrc: "/assets/tools-compare/box-before.webp",
    afterSrc: "/assets/tools-compare/box-after.webp",
    beforeLabel: "2D sheet",
    afterLabel: "Assembled",
    specs: [
      "Custom width, height, depth, and thickness",
      "Automatic kerf offset calibration",
    ],
  },
  {
    index: "04",
    category: "cad",
    categoryLabel: "3D & CAD",
    title: "3D Birdhouse Generator",
    desc: "Configure 9-part wooden birdhouse ornaments with live 3D exploded assembly, press-fit bumps, and 36 trim profiles.",
    href: "/tools/birdhouse-generator",
    format: "SVG · DXF",
    action: "Open Birdhouse Studio",
    beforeSrc: "/assets/tools-compare/birdhouse-before.webp",
    afterSrc: "/assets/tools-compare/birdhouse-after.webp",
    beforeLabel: "9-part CAD",
    afterLabel: "3D house",
    specs: [
      "Live 3D, exploded, and 1:1 sheet views",
      "36 hanger, roof, entrance, and base styles",
    ],
  },
  {
    index: "05",
    category: "costing",
    categoryLabel: "Nesting & costing",
    title: "Power & Speed Test Matrix",
    desc: "Build calibrated speed vs. power grids with friction-fit kerf slits for CO2, Fiber, and Diode lasers.",
    href: "/tools/test-matrix",
    format: "SVG · DXF",
    action: "Open Test Matrix",
    beforeSrc: "/assets/tools-compare/test-matrix-before.webp",
    afterSrc: "/assets/tools-compare/test-matrix-after.webp",
    beforeLabel: "Uncalibrated",
    afterLabel: "Test grid",
    specs: [
      "Speed and power step matrices",
      "LightBurn C00 and C01 layer export",
    ],
  },
  {
    index: "06",
    category: "cad",
    categoryLabel: "3D & CAD",
    title: "Living Hinge Generator",
    desc: "Generate flexible lattice slit patterns to bend rigid 3mm–6mm plywood and acrylic into curved boxes and lamp shades.",
    href: "/tools/living-hinge",
    format: "SVG · DXF",
    action: "Open Living Hinge",
    beforeSrc: "/assets/tools-compare/living-hinge-before.webp",
    afterSrc: "/assets/tools-compare/living-hinge-after.webp",
    beforeLabel: "Flat slits",
    afterLabel: "90° bend",
    specs: [
      "Custom width, height, and cut length",
      "Tuned for 3mm to 6mm plywood tolerances",
    ],
  },
  {
    index: "07",
    category: "costing",
    categoryLabel: "Nesting & costing",
    title: "Sheet Nesting Estimator",
    desc: "Estimate parts per sheet, material yield, scrap waste, and stock cost across standard laser bed sizes.",
    href: "/tools/nesting",
    format: "Yield plan",
    action: "Open Nesting Estimator",
    beforeSrc: "/assets/tools-compare/nesting-before.webp",
    afterSrc: "/assets/tools-compare/nesting-after.webp",
    beforeLabel: "Scattered",
    afterLabel: "Nested",
    specs: [
      "Presets for 600×400 and 1200×600 beds",
      "90° rotation and scrap percentage readout",
    ],
  },
  {
    index: "08",
    category: "engraving",
    categoryLabel: "Engraving & trace",
    title: "Photo to Laser SVG",
    desc: "Trace JPG and PNG images directly in your browser into closed vector cut paths on LightBurn Layer C00.",
    href: "/tools/photo-to-svg",
    format: "SVG",
    action: "Open Photo to SVG",
    beforeSrc: "/assets/tools-compare/photo-to-svg-before.webp",
    afterSrc: "/assets/tools-compare/photo-to-svg-after.webp",
    beforeLabel: "B&W photo",
    afterLabel: "SVG stencil",
    specs: [
      "Client-side tracing with RDP smoothing",
      "Zero watermark, LightBurn C00 red paths",
    ],
  },
  {
    index: "09",
    category: "engraving",
    categoryLabel: "Engraving & trace",
    title: "Image to CAD DXF",
    desc: "Convert raster artwork into closed AutoCAD R12 DXF polylines scaled in millimeters for laser and CNC workflows.",
    href: "/tools/image-to-dxf",
    format: "DXF",
    action: "Open Image to DXF",
    beforeSrc: "/assets/tools-compare/image-to-dxf-before.webp",
    afterSrc: "/assets/tools-compare/image-to-dxf-after.webp",
    beforeLabel: "Raster",
    afterLabel: "DXF paths",
    specs: [
      "AutoCAD R12 ASCII polyline standard",
      "Vectric, Fusion 360, and LightBurn ready",
    ],
  },
  {
    index: "10",
    category: "engraving",
    categoryLabel: "Engraving & trace",
    title: "Laser Halftone Generator",
    desc: "Convert portraits into laser-ready dots, squares, diamonds, lines, or crosshatch patterns with inverted slate mode.",
    href: "/tools/halftone-generator",
    format: "SVG · BMP · PNG",
    action: "Open Halftone Studio",
    beforeSrc: "/assets/tools-compare/halftone-before.webp",
    afterSrc: "/assets/tools-compare/halftone-after.webp",
    beforeLabel: "Source B&W",
    afterLabel: "Halftone",
    specs: [
      "Five pattern modes plus dark slate invert",
      "1:1 mm SVG, PNG, and 8-bit BMP downloads",
    ],
  },
  {
    index: "11",
    category: "engraving",
    categoryLabel: "Engraving & trace",
    title: "Depth Map & 3D Relief",
    desc: "Create 2.5D grayscale relief heightmaps in your browser with interactive Three.js preview and coin bevel feathering.",
    href: "/tools/depth-map",
    format: "BMP · PNG",
    action: "Open Depth Map Tool",
    beforeSrc: "/assets/tools-compare/depth-map-before.webp",
    afterSrc: "/assets/tools-compare/depth-map-after.webp",
    beforeLabel: "Medallion",
    afterLabel: "Depth map",
    specs: [
      "Brass coin, birch, slate, and stamp presets",
      "Gaussian smoothing and edge detail boost",
    ],
  },
  {
    index: "12",
    category: "cad",
    categoryLabel: "3D & CAD",
    title: "Jigsaw Puzzle Maker",
    desc: "Generate interlocking puzzles up to 30×30 (900 pieces) with single-line interior cuts to prevent double-burns.",
    href: "/tools/puzzle-maker",
    format: "SVG · DXF",
    action: "Open Puzzle Maker",
    beforeSrc: "/assets/tools-compare/puzzle-before.webp",
    afterSrc: "/assets/tools-compare/puzzle-after.webp",
    beforeLabel: "Artwork",
    afterLabel: "Puzzle cut",
    specs: [
      "Single-line continuous interior cut paths",
      "Photo alignment overlay and optional frame",
    ],
  },
  {
    index: "13",
    category: "cad",
    categoryLabel: "3D & CAD",
    title: "Family Crossword Generator",
    desc: "Arrange family names into an intersecting Scrabble-style tile wall sign with score bevel lines and backing plate.",
    href: "/tools/family-crossword",
    format: "SVG · DXF",
    action: "Open Crossword Builder",
    beforeSrc: "/assets/tools-compare/crossword-before.webp",
    afterSrc: "/assets/tools-compare/crossword-after.webp",
    beforeLabel: "Loose tiles",
    afterLabel: "Crossword",
    specs: [
      "Auto-intersecting name layout solver",
      "Optional point values and inner score bevels",
    ],
  },
  {
    index: "14",
    category: "engraving",
    categoryLabel: "Engraving & trace",
    title: "LaserAI Prompt-to-Vector",
    desc: "Turn text prompts into closed vector contours with separated red Cut and black Engrave layers ready for cutting.",
    href: "/#laser-ai",
    format: "SVG",
    action: "Open LaserAI Studio",
    beforeSrc: "/assets/tools-compare/laser-ai-before.webp",
    afterSrc: "/assets/tools-compare/laser-ai-after.webp",
    beforeLabel: "Sketch",
    afterLabel: "SVG vector",
    specs: [
      "Keychain, stencil, and engraving modes",
      "LightBurn C00 and C01 separated layers",
    ],
  },
];

const subscribeNoop = () => () => {};
const getServerWorkspaceUrl = () => PRODUCTION_WORKSPACE_URL;
const getClientWorkspaceUrl = () => {
  try {
    return resolveWorkspaceBaseUrl() || PRODUCTION_WORKSPACE_URL;
  } catch {
    return PRODUCTION_WORKSPACE_URL;
  }
};

export default function ToolsHubClient() {
  const [category, setCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const workspaceBase = useSyncExternalStore(
    subscribeNoop,
    getClientWorkspaceUrl,
    getServerWorkspaceUrl
  );
  const startFreeHref = useMemo(() => {
    try {
      return buildWorkspaceDestinationUrl("dashboard", { baseUrl: workspaceBase, mode: "signup" });
    } catch {
      return `${PRODUCTION_WORKSPACE_URL}/?mode=signup`;
    }
  }, [workspaceBase]);

  const featuredTool = TOOLS[0];
  const isDefaultView = category === "all" && searchQuery.trim() === "";

  const categoryCounts = useMemo(() => {
    const counts = { all: TOOLS.length, cad: 0, engraving: 0, costing: 0 };
    for (const t of TOOLS) {
      if (counts[t.category] !== undefined) counts[t.category] += 1;
    }
    return counts;
  }, []);

  const gridTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS.filter((t) => {
      if (isDefaultView && t.featured) return false;
      if (category !== "all" && t.category !== category) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q) ||
        t.format.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [category, searchQuery, isDefaultView]);

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-[#141415] text-[#EDEDED] pt-24 pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Quiet Left-Aligned Page Header */}
          <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-8 border-b border-[#EDEDED]/[0.08]">
            <div>
              <h1 className="text-3xl sm:text-4xl font-medium text-[#EDEDED] tracking-[-0.02em]">
                Laser and CNC workshop tools
              </h1>
              <p className="text-base text-[#A1A1A6] max-w-2xl mt-2 leading-relaxed">
                Fourteen browser utilities for 3D kits, press-fit boxes, halftone engraving, nesting, and job costing — calibrated for LightBurn, xTool, and Glowforge
              </p>
            </div>
            <p className="text-xs font-mono tabular-nums text-[#94949B] whitespace-nowrap">
              {`${TOOLS.length} tools · 1:1 mm SVG & DXF · No install`}
            </p>
          </header>

          {/* Featured Flagship Showcase — SnapCut 3D */}
          {isDefaultView && featuredTool && (
            <section
              aria-label="Featured tool: SnapCut 3D"
              className="mt-8 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
            >
              <div className="lg:col-span-5 flex flex-col justify-center">
                <p className="text-xs font-mono tabular-nums text-[#94949B]">
                  {featuredTool.index} · Featured tool
                </p>
                <h2 className="text-2xl sm:text-3xl font-medium text-[#EDEDED] tracking-[-0.015em] mt-2">
                  {featuredTool.title}
                </h2>
                <p className="text-sm text-[#A1A1A6] mt-3 leading-relaxed">
                  {featuredTool.desc}
                </p>

                <ul className="mt-4 space-y-2 text-xs text-[#A1A1A6]">
                  {featuredTool.specs.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="text-[#85858B]" aria-hidden="true">·</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-4 mt-6">
                  <Link
                    href={featuredTool.href}
                    className={`inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#FE7733] hover:bg-[#e8692a] text-[#0F0F10] text-sm font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] active:scale-[0.98] ${EASE}`}
                  >
                    <span>{featuredTool.action}</span>
                    <ArrowRight size={16} strokeWidth={1.5} className="text-[#0F0F10]" />
                  </Link>
                  <a
                    href="#all-tools"
                    className={`text-sm text-[#A1A1A6] hover:text-[#EDEDED] ${EASE}`}
                  >
                    Browse all tools
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7">
                <BeforeAfterSlider
                  beforeSrc={featuredTool.beforeSrc}
                  afterSrc={featuredTool.afterSrc}
                  beforeLabel={featuredTool.beforeLabel}
                  afterLabel={featuredTool.afterLabel}
                  alt={featuredTool.title}
                  compact
                />
              </div>
            </section>
          )}

          {/* Category Filter & Search Toolbar */}
          <section id="all-tools" className="mt-12 scroll-mt-24">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#EDEDED]/[0.08]">
              <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Tool categories">
                {TOOL_CATEGORIES.map((cat) => {
                  const active = cat.id === category;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCategory(cat.id)}
                      className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm font-medium border whitespace-nowrap ${EASE} ${
                        active
                          ? "bg-[#232325] border-[#EDEDED]/[0.12] text-[#EDEDED]"
                          : "bg-transparent border-transparent text-[#A1A1A6] hover:text-[#EDEDED] hover:bg-[#232325]/50"
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span className="text-xs font-mono tabular-nums text-[#85858B]">
                        {categoryCounts[cat.id]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  size={16}
                  strokeWidth={1.5}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#85858B]"
                />
                <input
                  id="tools-hub-search"
                  name="toolsSearch"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tools"
                  aria-label="Search workshop tools"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0F0F10] border border-[#EDEDED]/[0.08] text-sm text-[#EDEDED] placeholder:text-[#85858B] focus:outline-none focus:border-[#FE7733]/60"
                />
              </div>
            </div>

            {/* Tools Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
              {gridTools.map((tool) => {
                const isWideRow = isDefaultView && tool.index === "14";
                return (
                  <article
                    key={tool.href}
                    className={`group bg-[#19191B] border border-[#EDEDED]/[0.08] hover:border-[#EDEDED]/[0.16] rounded-2xl p-5 ${EASE} ${
                      isWideRow
                        ? "md:col-span-2 lg:col-span-3 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                        : "flex flex-col justify-between"
                    }`}
                  >
                    <div className={isWideRow ? "lg:col-span-5" : ""}>
                      <BeforeAfterSlider
                        beforeSrc={tool.beforeSrc}
                        afterSrc={tool.afterSrc}
                        beforeLabel={tool.beforeLabel}
                        afterLabel={tool.afterLabel}
                        alt={tool.title}
                        compact
                      />
                    </div>

                    <div className={isWideRow ? "lg:col-span-7 flex flex-col justify-center" : "flex flex-col flex-1 justify-between"}>
                      <div>
                        <div className={`flex items-center justify-between gap-2 text-xs font-mono ${isWideRow ? "" : "mt-4"}`}>
                          <span className="tabular-nums text-[#94949B]">
                            {tool.index} · {tool.categoryLabel}
                          </span>
                          <span className="text-[#A1A1A6]">{tool.format}</span>
                        </div>

                        <h3 className={`font-medium text-[#EDEDED] mt-2 ${isWideRow ? "text-xl" : "text-base"}`}>
                          {tool.title}
                        </h3>
                        <p className={`text-sm text-[#A1A1A6] mt-2 leading-relaxed ${isWideRow ? "max-w-xl" : ""}`}>
                          {tool.desc}
                        </p>

                        <ul className="mt-4 space-y-1 text-xs text-[#94949B]">
                          {tool.specs.slice(0, 2).map((spec) => (
                            <li key={spec} className="flex items-start gap-2">
                              <span aria-hidden="true">·</span>
                              <span>{spec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        href={tool.href}
                        className={`mt-6 pt-4 border-t border-[#EDEDED]/[0.06] flex items-center justify-between text-sm font-medium text-[#EDEDED] group-hover:text-[#FE7733] ${EASE}`}
                      >
                        <span>{tool.action}</span>
                        <ArrowRight size={16} strokeWidth={1.5} className="text-[#94949B] group-hover:text-[#FE7733]" />
                      </Link>
                    </div>
                  </article>
                );
              })}

              {gridTools.length === 0 && (
                <div className="col-span-full py-16 text-center rounded-2xl border border-dashed border-[#EDEDED]/[0.10] bg-[#19191B]">
                  <p className="text-sm text-[#A1A1A6]">No tools match that filter</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory("all");
                      setSearchQuery("");
                    }}
                    className={`mt-4 h-9 px-4 rounded-lg bg-[#232325] border border-[#EDEDED]/[0.10] text-sm font-medium text-[#EDEDED] hover:border-[#EDEDED]/[0.20] ${EASE}`}
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Asymmetric Bottom Conversion Band */}
          <section className="mt-16 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-2xl p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-medium text-[#EDEDED] tracking-[-0.015em]">
                Manage your workshop from one screen
              </h2>
              <p className="text-sm text-[#A1A1A6] mt-2 leading-relaxed">
                Keep sheet inventory, client quotes, active machine jobs, and nested LightBurn exports synchronized in 0Machine
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 flex-shrink-0">
              <a
                href={startFreeHref}
                className={`inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#FE7733] hover:bg-[#e8692a] text-[#0F0F10] text-sm font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] active:scale-[0.98] ${EASE}`}
              >
                <span>Start free</span>
                <ArrowRight size={16} strokeWidth={1.5} className="text-[#0F0F10]" />
              </a>
              <Link
                href="/calculator"
                className={`text-sm text-[#A1A1A6] hover:text-[#EDEDED] ${EASE}`}
              >
                Open cost calculator
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}
