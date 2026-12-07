"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  Box,
  Layers,
  Grid,
  Home,
  FolderOpen,
  ShieldCheck,
  Check,
  Cpu,
} from "lucide-react";
import AppLink from "./AppLink";
import { trackEvent } from "../lib/analytics";

const LaserAiSection = dynamic(() => import("./LaserAiSection"), {
  ssr: false,
  loading: () => (
    <div className="rounded-2xl border border-[#2C2E28] bg-[#141513] p-8 min-h-[280px] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[#FE7733] border-t-transparent animate-spin" />
    </div>
  ),
});

const CAD_GENERATORS = [
  {
    id: "birdhouse",
    title: "3D Birdhouse Generator",
    badge: "LIVE 3D HANDLES",
    badgeStyle: "bg-[#B1FA63] text-[#0E100F]",
    href: "/tools/birdhouse-generator",
    kind: "birdhouse",
    icon: Home,
    result:
      "Generates a 9-part press-fit wooden birdhouse ornament with interactive 3D dimension modifiers, kerf compensation, and an unfolded 1:1 SVG & AutoCAD R12 DXF cut sheet.",
  },
  {
    id: "box",
    title: "3D Finger-Joint Box",
    badge: "3D FOLD PREVIEW",
    badgeStyle: "bg-[#FE7733] text-[#0E100F]",
    href: "/tools/box-generator",
    kind: "box",
    icon: Box,
    result:
      "Generates open-top, fitted-lid, and sliding-lid finger-joint enclosures calibrated to your exact sheet thickness and kerf offset as ready-to-cut SVG and DXF plans.",
  },
  {
    id: "living_hinge",
    title: "Living Hinge Maker",
    badge: "FLEXIBLE WOOD",
    badgeStyle: "bg-[#1A1D18] text-[#FFFCE1] border border-[#32362D]",
    href: "/tools/living-hinge",
    kind: "hinge",
    icon: Layers,
    result:
      "Calculates staggered kerf-relief slit lattices so rigid 3mm to 6mm plywood or acrylic sheets bend smoothly around curved box spines and lamps.",
  },
  {
    id: "test_matrix",
    title: "Power × Speed Matrix",
    badge: "CALIBRATION",
    badgeStyle: "bg-[#1A1D18] text-[#FFFCE1] border border-[#32362D]",
    href: "/tools/test-matrix",
    kind: "matrix",
    icon: Grid,
    result:
      "Builds a single-pass speed vs. power calibration grid with kerf test slots to dial in clean cuts on new wood or acrylic batches.",
  },
];

function CadGraphicPreview({ kind }) {
  if (kind === "birdhouse") {
    return (
      <svg viewBox="0 0 240 150" className="w-full h-full bg-[#0C0F12]" aria-hidden="true">
        <polygon points="84,82 128,56 172,82 172,130 128,142 84,130" fill="#2A190C" stroke="#180D05" strokeWidth="1.2" />
        <polygon points="128,56 172,82 168,128 128,140" fill="#D5D0C6" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="84,82 128,56 128,140 88,128" fill="#BDB7AC" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="74,86 128,48 132,53 80,92" fill="#E5E0D6" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="128,48 182,86 176,92 124,53" fill="#C9C3B8" stroke="#2B1708" strokeWidth="1.6" />
        <path d="M122,49 L122,34 A6,6 0 0 1 134,34 L134,49 Z" fill="#D5D0C6" stroke="#2B1708" strokeWidth="1.5" />
        <circle cx="148" cy="100" r="13" fill="#E5E0D6" stroke="#2B1708" strokeWidth="1.5" />
        <circle cx="148" cy="100" r="8" fill="#1C1008" />
        {[
          { x: 103, y: 66 },
          { x: 128, y: 46 },
          { x: 148, y: 100 },
          { x: 168, y: 84 },
          { x: 128, y: 124 },
          { x: 110, y: 108 },
        ].map((g, idx) => (
          <g key={idx}>
            <circle cx={g.x} cy={g.y} r="6.8" fill="none" stroke="#B1FA63" strokeWidth="0.9" strokeDasharray="2 1.5" opacity="0.85" />
            <circle cx={g.x} cy={g.y} r="4.2" fill="#B1FA63" stroke="#0E100F" strokeWidth="1.2" />
          </g>
        ))}
      </svg>
    );
  }
  if (kind === "box") {
    return (
      <svg viewBox="0 0 240 150" className="w-full h-full bg-[#0C0F12]" aria-hidden="true">
        <polygon points="64,68 120,38 176,68 120,98" fill="#E4DFD5" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="64,68 120,98 120,136 64,106" fill="#BDB7AC" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="176,68 120,98 120,136 176,106" fill="#D5D0C6" stroke="#2B1708" strokeWidth="1.6" />
        <line x1="64" y1="115" x2="120" y2="144" stroke="#FE7733" strokeWidth="1.4" strokeDasharray="3 2.5" />
        <line x1="120" y1="144" x2="176" y2="115" stroke="#B1FA63" strokeWidth="1.4" strokeDasharray="3 2.5" />
      </svg>
    );
  }
  if (kind === "hinge") {
    return (
      <svg viewBox="0 0 240 150" className="w-full h-full bg-[#0C0F12]" aria-hidden="true">
        <rect x="28" y="34" width="184" height="86" rx="6" fill="none" stroke="#FE7733" strokeWidth="1.6" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((col) => {
          const x = 48 + col * 14.4;
          const even = col % 2 === 0;
          return even ? (
            <g key={col} stroke="#B1FA63" strokeWidth="1.3" strokeLinecap="round">
              <line x1={x} y1="42" x2={x} y2="73" />
              <line x1={x} y1="83" x2={x} y2="112" />
            </g>
          ) : (
            <g key={col} stroke="#B1FA63" strokeWidth="1.3" strokeLinecap="round">
              <line x1={x} y1="34" x2={x} y2="56" />
              <line x1={x} y1="65" x2={x} y2="90" />
              <line x1={x} y1="99" x2={x} y2="120" />
            </g>
          );
        })}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 150" className="w-full h-full bg-[#0C0F12]" aria-hidden="true">
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3, 4].map((c) => {
          const alpha = 0.2 + ((r + c) / 8) * 0.75;
          return (
            <rect
              key={`${r}-${c}`}
              x={38 + c * 34}
              y={32 + r * 24}
              width="24"
              height="18"
              rx="3"
              fill={`rgba(254, 119, 51, ${alpha.toFixed(2)})`}
              stroke="#FE7733"
              strokeWidth="1"
            />
          );
        })
      )}
    </svg>
  );
}

const VAULT_CATEGORIES = [
  "3D Layered Art",
  "Home Decor & Signs",
  "Seasonal & Occasions",
  "Jewelry & Earrings",
  "Boxes & Living Hinges",
  "General Laser Packs",
];

const VAULT_GALLERY_PACKS = [
  {
    title: "6-Layer Forest Bear Mandala",
    category: "3D Layered Art",
    formats: "SVG · DXF · PDF",
    thumb: "/assets/designs/animal_bear_multilayer.webp",
  },
  {
    title: "Interlocking 3D Mechanical Globe",
    category: "3D Layered Art",
    formats: "SVG · DXF",
    thumb: "/assets/designs/3d_puzzle_globe.webp",
  },
  {
    title: "Gear & Living Hinge Wall Clock",
    category: "Home Decor & Signs",
    formats: "SVG · DXF · AI",
    thumb: "/assets/designs/wall_clock.webp",
  },
  {
    title: "Multi-Tier Layered World Map",
    category: "Home Decor & Signs",
    formats: "SVG · DXF · PDF",
    thumb: "/assets/designs/world_map.webp",
  },
  {
    title: "5-Tier Shadow Box Rose",
    category: "3D Layered Art",
    formats: "SVG · DXF · PDF",
    thumb: "/assets/designs/layered_rose.webp",
  },
  {
    title: "Living Hinge & Finger-Joint Boxes",
    category: "Boxes & Living Hinges",
    formats: "SVG · DXF · PDF",
    thumb: "/assets/designs/gift_boxes.webp",
  },
  {
    title: "Geometric & Floral Earrings Pack",
    category: "Jewelry & Earrings",
    formats: "SVG · DXF · PDF · AI",
    thumb: "/assets/designs/earring_bundle.webp",
  },
  {
    title: "Holiday Ornaments & Baubles Pack",
    category: "Seasonal & Occasions",
    formats: "SVG · DXF · PDF",
    thumb: "/assets/designs/christmas_bundle.webp",
  },
];

export default function CreateGenerateSection() {
  return (
    <section
      id="create-generate"
      className="relative py-16 sm:py-24 bg-[#0E100F] border-b border-[#232520]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16 sm:space-y-20">
        {/* Section Header */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#2C2E28] bg-[#141513] mb-4">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#B1FA63]">
              Layer 02 — Create &amp; Produce
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.1] tracking-[-0.025em] mb-4">
            From an Idea to a Cut-Ready Design.
          </h2>
          <p className="text-base sm:text-lg text-[#94A0B2] leading-relaxed">
            Create, customize, and prepare laser-ready designs with integrated AI and parametric tools.
          </p>
        </div>

        {/* ============================================================ */}
        {/* CAPABILITY A — AI LASER STUDIO (SINGLE CLEAN LIVE WORKSPACE) */}
        {/* ============================================================ */}
        <div className="rounded-2xl border border-[#262823] bg-[#111311] p-5 sm:p-8 lg:p-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#FE7733]">
                <Sparkles size={14} aria-hidden="true" />
                <span>Capability A · AI Laser Studio · Live Demo</span>
              </div>
              <h3 className="text-xl sm:text-3xl font-black font-[Outfit] text-[#FFFCE1] tracking-tight">
                Type an Idea. Get Cut-Ready Vectors.
              </h3>
              <p className="text-sm sm:text-base text-[#94A0B2] leading-relaxed">
                Describe an ornament, sign, stencil, or multi-layer piece to generate closed SVG and DXF cutting paths formatted for LightBurn, xTool, Glowforge, and Ruida workflows.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
              <AppLink
                eventName="ai_studio_click"
                eventMeta={{ source: "capability_a_cta" }}
                trackSignupStart
                signupSource="ai_studio_cta"
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-bold text-sm font-[Outfit] transition-colors"
              >
                <span>Start Free</span>
                <ArrowRight size={15} aria-hidden="true" />
              </AppLink>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-[#D6DCE8]">
            {[
              "Cut & Engrave, Stencil, Keychain & Multi-Layer modes",
              "Closed-contour SVG path synthesis",
              "Direct export for laser & CNC CAM software",
            ].map((item) => (
              <div key={item} className="inline-flex items-center gap-2">
                <Check size={14} className="text-[#B1FA63] flex-shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Single Clean Interactive LaserAI Studio */}
          <LaserAiSection embedded />
        </div>

        {/* ============================================================ */}
        {/* CAPABILITY B — PARAMETRIC 3D CAD                             */}
        {/* ============================================================ */}
        <div id="cad-tools" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#B1FA63] mb-2">
                <Box size={14} aria-hidden="true" />
                <span>Capability B · Parametric 3D CAD</span>
              </div>
              <h3 className="text-xl sm:text-3xl font-black font-[Outfit] text-[#FFFCE1] tracking-tight mb-2">
                Parametric 3D Generators for Press-Fit Laser Parts
              </h3>
              <p className="text-sm sm:text-base text-[#94A0B2] leading-relaxed">
                Skip manual tab redrawing when material thickness changes. Adjust dimensions in millimeters or inches and export 1:1 flat cutting plans immediately.
              </p>
            </div>

            <Link
              href="/tools"
              onClick={() =>
                trackEvent("cad_generator_click", {
                  generator: "tools_hub",
                  destination: "/tools",
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-[#2E302A] hover:border-[#B1FA63]/60 bg-[#141513] text-xs sm:text-sm font-semibold text-[#FFFCE1] font-[Outfit] transition-colors self-start md:self-auto"
            >
              <span>Explore 3D CAD &amp; AI Tools</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {/* 4 Graphic 3D CAD Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {CAD_GENERATORS.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.id}
                  href={tool.href}
                  onClick={() =>
                    trackEvent("cad_generator_click", {
                      generator: tool.id,
                      destination: tool.href,
                    })
                  }
                  className="group rounded-2xl bg-[#131513] border border-[#262823] hover:border-[#B1FA63]/60 overflow-hidden flex flex-col justify-between transition-colors"
                >
                  <div>
                    <div className="relative aspect-[16/10] bg-[#0C0F12] overflow-hidden border-b border-[#232520]">
                      <CadGraphicPreview kind={tool.kind} />
                      <span
                        className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider ${tool.badgeStyle}`}
                      >
                        {tool.badge}
                      </span>
                    </div>

                    <div className="p-4 sm:p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-base font-bold font-[Outfit] text-[#FFFCE1]">
                          {tool.title}
                        </h4>
                        <Icon size={15} className="text-[#FE7733] flex-shrink-0" />
                      </div>
                      <p className="text-xs text-[#94A0B2] leading-relaxed">
                        {tool.result}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 sm:px-5 pb-4 pt-1 flex items-center gap-1.5 text-xs font-bold text-[#FE7733] group-hover:text-[#FF955E] font-[Outfit]">
                    <span>Open Generator</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* ============================================================ */}
        {/* CAPABILITY C — COMMERCIAL DESIGN VAULT                       */}
        {/* ============================================================ */}
        <div
          id="designs-vault"
          className="rounded-2xl border border-[#262823] bg-[#111311] p-5 sm:p-8 lg:p-10 space-y-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#FE7733]">
                <FolderOpen size={14} aria-hidden="true" />
                <span>Capability C · Commercial Design Vault</span>
              </div>
              <h3 className="text-xl sm:text-3xl font-black font-[Outfit] text-[#FFFCE1] tracking-tight">
                Ready-to-Cut Commercial Library Inside Your Workspace
              </h3>
              <p className="text-sm sm:text-base text-[#94A0B2] leading-relaxed">
                Browse categorized laser-cut product packs in <strong className="text-[#FFFCE1]">SVG, DXF, PDF, and AI</strong> formats directly inside 0Machine, then move selected files straight into sheet nesting and job costing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
              <AppLink
                eventName="design_vault_click"
                eventMeta={{ action: "start_free_vault" }}
                trackSignupStart
                signupSource="design_vault_cta"
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-bold text-sm font-[Outfit] transition-colors"
              >
                <span>Start Free</span>
                <ArrowRight size={15} aria-hidden="true" />
              </AppLink>
              <Link
                href="/designs"
                onClick={() =>
                  trackEvent("design_vault_click", {
                    action: "browse_catalog",
                    destination: "/designs",
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#2E302A] hover:border-[#3E4138] bg-[#141513] text-xs sm:text-sm font-semibold text-[#FFFCE1] font-[Outfit] transition-colors"
              >
                <span>Browse All Categories</span>
              </Link>
            </div>
          </div>

          {/* Searchable Categories + Commercial License Strip */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap gap-1.5">
              {VAULT_CATEGORIES.map((cat) => (
                <span
                  key={cat}
                  className="px-3 py-1.5 rounded-lg bg-[#161815] border border-[#2A2C26] text-xs text-[#D6DCE8]"
                >
                  {cat}
                </span>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 text-xs text-[#B1FA63] font-mono">
              <ShieldCheck size={15} className="flex-shrink-0" />
              <span>Commercial physical-product resale included on paid plans</span>
            </div>
          </div>

          {/* 8 Physical Laser-Cut Product Photography Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {VAULT_GALLERY_PACKS.map((pack) => (
              <Link
                key={pack.title}
                href="/designs"
                onClick={() =>
                  trackEvent("design_vault_click", {
                    action: "pack_photo_click",
                    pack: pack.title,
                  })
                }
                className="group rounded-xl border border-[#242721] hover:border-[#FE7733]/60 bg-[#141614] overflow-hidden transition-colors"
              >
                <div className="aspect-square bg-[#0B0C0B] overflow-hidden">
                  <img
                    src={pack.thumb}
                    alt={`${pack.title} physical laser-cut product preview`}
                    width={400}
                    height={400}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-3">
                  <p className="text-[10px] font-mono text-[#B1FA63] uppercase tracking-wider mb-0.5">
                    {pack.formats}
                  </p>
                  <h4 className="text-xs sm:text-sm font-bold text-[#FFFCE1] line-clamp-1 font-[Outfit]">
                    {pack.title}
                  </h4>
                  <p className="text-[11px] text-[#8B95A8] mt-0.5">{pack.category}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
