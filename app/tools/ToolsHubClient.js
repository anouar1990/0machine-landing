"use client";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ParticleField from "../components/ParticleField";
import { Box, Calculator, Layers, Cpu, ArrowRight, ShieldCheck, Zap, Sparkles, Grid, Home, CircleDot, Puzzle, Grid2x2 } from "lucide-react";
import Link from "next/link";
import BeforeAfterSlider from "../components/tools/BeforeAfterSlider";

export default function ToolsHubPage() {
  const tools = [
    {
      title: "SnapCut 3D — Modular Laser Kit Studio",
      desc: "Build cars, biplanes, sailboats & desk caddies in 3D from 52 shared 10mm parametric parts. Auto kerf compensation, exploded view & 1:1 LightBurn SVG/DXF export.",
      href: "/tools/snapcut-3d",
      icon: Box,
      badge: "New · 3D Kit Builder",
      action: "Launch SnapCut 3D →",
      beforeSrc: "/assets/nanobanana/smart-nesting-sheet.webp",
      afterSrc: "/assets/nanobanana/parametric-3d-cad.webp",
      beforeLabel: "2D PARTS",
      afterLabel: "3D MODEL",
      features: ["52 Shared Universal 10mm Parts", "Car, Biplane, Sailboat & Caddy Templates", "Live Thickness & Kerf Adaptation", "Free 3D Builder & Kerf Fit-Test"],
    },
    {
      title: "Job Cost & Quote Calculator",
      desc: "Calculate true production costs by factoring cutting speeds, pierce times, material unit cost, gas consumption, electricity, and labor.",
      href: "/calculator",
      icon: Calculator,
      badge: "Profit Optimizer",
      action: "Open Cost Calculator →",
      beforeSrc: "/assets/tools-compare/calculator-before.webp",
      afterSrc: "/assets/tools-compare/calculator-after.webp",
      beforeLabel: "GUESSWORK",
      afterLabel: "PRO QUOTE",
      features: ["Real-Time Selling Price Formula", "Electricity & Machine Wear Rates", "Dynamic Margin Percentage", "Client-Ready PDF Estimates & WhatsApp"],
    },
    {
      title: "Free Laser Box Generator",
      desc: "Generate custom finger-joint boxes with live 2D preview, kerf compensation, and instant LightBurn SVG & AutoCAD DXF download.",
      href: "/tools/box-generator",
      icon: Box,
      badge: "Most Popular",
      action: "Launch Box Generator →",
      beforeSrc: "/assets/tools-compare/box-before.webp",
      afterSrc: "/assets/tools-compare/box-after.webp",
      beforeLabel: "2D SHEET",
      afterLabel: "ASSEMBLED",
      features: ["Custom W × H × D & Thickness", "Automatic Kerf Offset (0.15mm)", "1-Click DXF & SVG Export", "100% Free · No Sign Up"],
    },
    {
      title: "3D Birdhouse Ornament Generator",
      desc: "Design custom 9-part wooden laser-cut birdhouse ornaments with live 3D assembly & exploded preview, 36 decorative styles, press-fit bumps, and 1:1 SVG/DXF export.",
      href: "/tools/birdhouse-generator",
      icon: Home,
      badge: "New · 3D Studio",
      action: "Launch Birdhouse Studio →",
      beforeSrc: "/assets/tools-compare/birdhouse-before.webp",
      afterSrc: "/assets/tools-compare/birdhouse-after.webp",
      beforeLabel: "9-PART CAD",
      afterLabel: "3D HOUSE",
      features: ["Live 3D + Exploded & 1:1 Sheet View", "36 Hanger, Roof, Entrance & Base Styles", "Press-Fit Bumps & Kerf Offset", "Cut-Ready 1:1 SVG & AutoCAD DXF"],
    },
    {
      title: "Laser Power & Speed Test Matrix",
      desc: "Generate custom speed vs. power calibration grids with kerf test slits for CO2, Fiber, and Diode lasers. Zero test waste on new material batches.",
      href: "/tools/test-matrix",
      icon: Grid,
      badge: "Zero Guesswork",
      action: "Generate Test Matrix →",
      beforeSrc: "/assets/tools-compare/test-matrix-before.webp",
      afterSrc: "/assets/tools-compare/test-matrix-after.webp",
      beforeLabel: "UNCALIBRATED",
      afterLabel: "TEST GRID",
      features: ["Speed & Power Step Grids", "Kerf Slits for Friction Fit", "LightBurn C00/C01 Layer Export", "CO2, Fiber & Diode Calibrated"],
    },
    {
      title: "Laser Living Hinge Generator",
      desc: "Parametric flexible wood lattice patterns. Bend rigid 3mm–6mm plywood and acrylic into smooth curved boxes, notebook spines, and lamps.",
      href: "/tools/living-hinge",
      icon: Layers,
      badge: "Flexible Wood CAD",
      action: "Generate Living Hinge →",
      beforeSrc: "/assets/tools-compare/living-hinge-before.webp",
      afterSrc: "/assets/tools-compare/living-hinge-after.webp",
      beforeLabel: "FLAT SLITS",
      afterLabel: "90° BEND",
      features: ["Custom Width, Height & Cut Length", "Staggered Lattice Slit Layout", "Instant LightBurn SVG & DXF", "3-6mm Plywood Tolerances"],
    },
    {
      title: "Laser & CNC Sheet Nesting Estimator",
      desc: "Calculate exact parts per sheet, sheet yield percentage, scrap waste, and material costs. Stop guessing sheet quantities on production runs.",
      href: "/tools/nesting",
      icon: Layers,
      badge: "Scrap Reducer",
      action: "Estimate Sheet Yield →",
      beforeSrc: "/assets/tools-compare/nesting-before.webp",
      afterSrc: "/assets/tools-compare/nesting-after.webp",
      beforeLabel: "SCATTERED",
      afterLabel: "NESTED",
      features: ["Standard Bed Presets (600×400, 1200×600)", "90° Rotational Optimization", "Total Material Cost & Gross Profit", "Instant Scrap Waste %"],
    },
    {
      title: "Photo to Laser SVG Converter",
      desc: "Convert raster photos (JPG, PNG) into clean, closed vector cut paths with LightBurn Layer C00 compliance and automatic kerf preview.",
      href: "/tools/photo-to-svg",
      icon: Sparkles,
      badge: "Free Vectorizer",
      action: "Convert Photo to SVG →",
      beforeSrc: "/assets/tools-compare/photo-to-svg-before.webp",
      afterSrc: "/assets/tools-compare/photo-to-svg-after.webp",
      beforeLabel: "B&W PHOTO",
      afterLabel: "SVG STENCIL",
      features: ["Client-Side Fast Tracing", "LightBurn C00 Red Layer", "RDP Node Smoothing", "100% Free · Zero Watermark"],
    },
    {
      title: "Image to CAD DXF Converter",
      desc: "Transform PNG and JPG images into closed AutoCAD R12 DXF polylines calibrated for CNC routers, plasma tables, and laser cutters.",
      href: "/tools/image-to-dxf",
      icon: Cpu,
      badge: "CAD Polylines",
      action: "Convert Image to DXF →",
      beforeSrc: "/assets/tools-compare/image-to-dxf-before.webp",
      afterSrc: "/assets/tools-compare/image-to-dxf-after.webp",
      beforeLabel: "RASTER",
      afterLabel: "DXF PATHS",
      features: ["AutoCAD R12 ASCII Standard", "Millimeter Coordinate Scaling", "Vectric & Fusion 360 Ready", "1-Click DXF Download"],
    },
    {
      title: "Laser Halftone Generator",
      desc: "Turn any photo into laser-ready halftone dots, squares, diamonds, lines, or crosshatch vectors with inverted slate/metal mode and instant SVG, PNG & 8-bit BMP downloads.",
      href: "/tools/halftone-generator",
      icon: CircleDot,
      badge: "New · Halftone CAD",
      action: "Open Halftone Studio →",
      beforeSrc: "/assets/tools-compare/halftone-before.webp",
      afterSrc: "/assets/tools-compare/halftone-after.webp",
      beforeLabel: "SOURCE B&W",
      afterLabel: "HALFTONE",
      features: ["Dots, Squares, Diamonds, Lines & Crosshatch", "Inverted Dark Slate & Metal Support", "LightBurn SVG (1:1 mm), PNG & 8-bit BMP", "100% Free · Zero Sign Up"],
    },
    {
      title: "Depth Map & 3D Relief Converter",
      desc: "Generate smooth 2.5D grayscale relief heightmaps in your browser with interactive Three.js 3D preview, edge detail boost, and outer coin bevel feathering.",
      href: "/tools/depth-map",
      icon: Layers,
      badge: "New · 2.5D Relief",
      action: "Open Depth Map Tool →",
      beforeSrc: "/assets/tools-compare/depth-map-before.webp",
      afterSrc: "/assets/tools-compare/depth-map-after.webp",
      beforeLabel: "MEDALLION",
      afterLabel: "DEPTH MAP",
      features: ["Live Interactive Three.js 3D Relief View", "Brass Coin, Birch, Slate & Stamp Presets", "Gaussian Smoothing & Edge Detail Boost", "Instant 8-Bit Grayscale BMP & PNG"],
    },
    {
      title: "Jigsaw Puzzle Maker",
      desc: "Create custom laser-cut jigsaw puzzles up to 900 pieces (30×30) using single-line continuous cuts with zero double-burns, photo alignment overlay & optional tray frame.",
      href: "/tools/puzzle-maker",
      icon: Puzzle,
      badge: "New · Zero Double-Burn",
      action: "Create Jigsaw Puzzle →",
      beforeSrc: "/assets/tools-compare/puzzle-before.webp",
      afterSrc: "/assets/tools-compare/puzzle-after.webp",
      beforeLabel: "ARTWORK",
      afterLabel: "PUZZLE CUT",
      features: ["Single-Line Continuous Interior Cuts", "2×2 up to 30×30 Grid (900 Pieces)", "Interlocking Tab Size & Jitter Controls", "1:1 mm LightBurn SVG & AutoCAD DXF"],
    },
    {
      title: "Family Crossword Generator",
      desc: "Automatically arrange family names into a valid intersecting Scrabble-style tile layout with optional point values, inner bevel score lines & backing wall plate.",
      href: "/tools/family-crossword",
      icon: Grid2x2,
      badge: "New · Wall Sign CAD",
      action: "Build Family Crossword →",
      beforeSrc: "/assets/tools-compare/crossword-before.webp",
      afterSrc: "/assets/tools-compare/crossword-after.webp",
      beforeLabel: "LOOSE TILES",
      afterLabel: "CROSSWORD",
      features: ["Auto-Intersecting Family Name Solver", "Optional Scrabble Points & Score Bevels", "Baltic Birch, Walnut & CAD Previews", "1:1 mm LightBurn SVG & AutoCAD DXF"],
    },
    {
      title: "LaserAI Prompt-to-Vector Studio",
      desc: "Turn text prompts into production-ready closed vector contours with separate Cut (#EF4444) and Engrave (#000000) layers in under 3 seconds.",
      href: "/#laser-ai",
      icon: Sparkles,
      badge: "AI Vector Engine",
      action: "Generate Vector Now →",
      beforeSrc: "/assets/tools-compare/laser-ai-before.webp",
      afterSrc: "/assets/tools-compare/laser-ai-after.webp",
      beforeLabel: "SKETCH",
      afterLabel: "SVG VECTOR",
      features: ["Prompt-to-SVG in 2.1s", "Automatic Kerf Compensation", "Keychain & Stencil Modes", "Direct LightBurn C00/C01 Layers"],
    },
  ];

  return (
    <>
      <ParticleField />
      <Navbar />

      <main className="min-h-screen pt-32 pb-24 relative z-10 bg-[#09090B] text-zinc-300">
        <div className="max-w-6xl mx-auto px-6">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#FE7733] font-mono font-bold uppercase tracking-[0.2em] bg-[#FE7733]/10 px-4 py-1.5 rounded-full border border-[#FE7733]/25 mb-4">
              <Zap size={13} />
              <span>FREE WORKSHOP SUITE</span>
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold font-[Outfit] text-white mb-4">
              Free Laser &amp; CNC <br />
              <span className="text-[#FE7733]">Production Tools</span>
            </h1>
            <p className="text-zinc-400 text-base sm:text-lg">
              Engineered for makers, fablabs, and commercial workshops. 100% free online CAD &amp; engraving utilities with zero sign-up required.
            </p>
          </div>

          {/* Tools Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-20">
            {tools.map((tool) => {
              const Icon = tool.icon;
              return (
                <div
                  key={tool.title}
                  className="bg-[#131316] border border-white/[0.1] rounded-2xl p-6 sm:p-7 hover:border-[#FE7733]/50 transition-all flex flex-col justify-between group"
                >
                  <div>
                    <div className="mb-4">
                      <BeforeAfterSlider
                        beforeSrc={tool.beforeSrc}
                        afterSrc={tool.afterSrc}
                        beforeLabel={tool.beforeLabel}
                        afterLabel={tool.afterLabel}
                        alt={tool.title}
                        compact
                      />
                    </div>

                    <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 rounded-xl bg-[#0E0E12] border border-white/[0.1] flex items-center justify-center text-[#FE7733]">
                        <Icon size={20} />
                      </div>
                      <span className="text-[11px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#FE7733]/10 text-[#FE7733] border border-[#FE7733]/25">
                        {tool.badge}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-white mb-2 font-[Outfit]">{tool.title}</h2>
                    <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed mb-6">{tool.desc}</p>

                    <ul className="space-y-2 mb-6">
                      {tool.features.map((feat, idx) => (
                        <li key={idx} className="flex items-center gap-2 text-xs text-zinc-300">
                          <ShieldCheck size={13} className="text-[#FE7733] flex-shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={tool.href}
                    className="w-full text-center py-3 px-4 rounded-xl font-bold text-xs bg-white/[0.04] hover:bg-[#FE7733] hover:text-[#09090B] text-zinc-200 border border-white/[0.1] transition-all flex items-center justify-center gap-1.5 group-hover:border-[#FE7733]"
                  >
                    <span>{tool.action}</span>
                  </Link>
                </div>
              );
            })}
          </div>

          {/* Bottom Conversion Banner */}
          <div className="bg-[#131316] border border-white/[0.12] rounded-3xl p-10 text-center max-w-4xl mx-auto">
            <span className="text-xs font-mono text-[#FE7733] font-extrabold uppercase tracking-widest">RUN SMARTER</span>
            <h3 className="text-3xl sm:text-4xl font-bold text-white mt-2 mb-3 font-[Outfit]">
              Manage Your Whole Workshop From One Screen
            </h3>
            <p className="text-zinc-400 text-sm sm:text-base max-w-2xl mx-auto mb-8">
              Keep your inventory synchronized, save client quotes, track live machine jobs, and export nested sheets directly to LightBurn with 0Machine Pro.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="https://app.0machine.com/?mode=signup"
                className="w-full sm:w-auto px-8 py-3.5 bg-[#FE7733] hover:bg-[#E56625] text-[#09090B] font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2"
              >
                <span>Start Free Forever</span>
                <ArrowRight size={16} />
              </a>
              <Link
                href="/calculator"
                className="w-full sm:w-auto px-8 py-3.5 bg-[#0E0E12] hover:border-white/30 text-white font-bold rounded-xl text-sm border border-white/[0.12] transition-all"
              >
                Open Cost Calculator
              </Link>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
