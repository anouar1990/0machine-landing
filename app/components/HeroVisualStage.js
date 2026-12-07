"use client";
import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Layers,
  Package,
  Clock,
  Sliders,
} from "lucide-react";
import AppLink from "./AppLink";

/**
 * Graphic UI Stage for the Hero section.
 * Presents each module of the 0Machine ecosystem using high-contrast technical UI cards,
 * vector CAD diagrams, and physical laser-cut product photography (no raw app screenshots).
 */
export default function HeroVisualStage({ currentView }) {
  const isInternalTool = Boolean(currentView.href && currentView.href.startsWith("/"));

  return (
    <div className="relative w-full max-w-5xl mx-auto">
      <div className="relative rounded-2xl overflow-hidden border border-[#2E302A] bg-[#0B0D0C] shadow-2xl shadow-black/70">
        {/* Top Studio Header Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 border-b border-[#22241F] bg-[#131512]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#eab308]/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]/60" />
          </div>

          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B0D0C] border border-[#282A24] text-[11px] font-mono text-[#94A0B2] min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B1FA63] flex-shrink-0" />
            <span className="text-[#FFFCE1] font-medium truncate">
              {currentView.route}
            </span>
          </div>

          {isInternalTool ? (
            <Link
              href={currentView.href}
              className="inline-flex items-center gap-1 px-3 py-1 min-h-[28px] rounded-lg bg-[#1A1D18] hover:bg-[#232720] border border-[#32352D] text-[#FFFCE1] text-[11px] font-bold font-[Outfit] transition-colors flex-shrink-0"
            >
              <span>Open Studio</span>
              <ArrowUpRight size={12} className="text-[#B1FA63]" />
            </Link>
          ) : (
            <AppLink
              trackSignupStart
              signupSource={`hero_stage_${currentView.id}`}
              className="inline-flex items-center gap-1 px-3 py-1 min-h-[28px] rounded-lg bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] text-[11px] font-bold font-[Outfit] transition-colors flex-shrink-0"
            >
              <span>Start Free</span>
              <ArrowUpRight size={12} />
            </AppLink>
          )}
        </div>

        {/* Graphic Visual Canvas */}
        <div className="relative w-full min-h-[320px] sm:min-h-[390px] bg-[#0A0C0B] overflow-hidden flex flex-col justify-between">
          {currentView.id === "workshop" && <WorkshopEcosystemVisual />}
          {currentView.id === "ai-studio" && <AiStudioVisual />}
          {currentView.id === "parametric-cad" && <ParametricCadVisual />}
          {currentView.id === "smart-nesting" && <SmartNestingVisual />}
          {currentView.id === "design-library" && <DesignLibraryVisual />}
        </div>

        {/* Explanatory Caption */}
        <div className="px-4 sm:px-6 py-3 bg-[#121412] border-t border-[#22241F] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs sm:text-sm text-[#94A0B2] leading-snug">
            {currentView.caption}
          </p>
          <span className="text-[11px] font-mono text-[#B1FA63] flex-shrink-0">
            Connected Ecosystem Module
          </span>
        </div>
      </div>
    </div>
  );
}

function WorkshopEcosystemVisual() {
  return (
    <div className="w-full h-full p-4 sm:p-7 flex flex-col justify-between gap-4 bg-[radial-gradient(circle_at_20%_20%,rgba(254,119,51,0.12),transparent_55%),radial-gradient(circle_at_85%_80%,rgba(177,250,99,0.09),transparent_50%)]">
      {/* Top Row: Connected Two-Layer Ecosystem Status */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-[#131614] border border-[#282B24] text-left">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#94A0B2] mb-1.5">
            <span>ACTIVE PRODUCTION</span>
            <Clock size={13} className="text-[#FE7733]" />
          </div>
          <div className="text-base sm:text-lg font-bold font-[Outfit] text-[#FFFCE1]">
            Custom Coaster Batch (×50)
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#94A0B2]">Birch Plywood · 3.0 mm</span>
            <span className="px-2 py-0.5 rounded bg-[#FE7733]/15 text-[#FE7733] border border-[#FE7733]/30">
              Cutting
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#131614] border border-[#282B24] text-left">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#94A0B2] mb-1.5">
            <span>SHEET INVENTORY</span>
            <Package size={13} className="text-[#B1FA63]" />
          </div>
          <div className="text-base sm:text-lg font-bold font-[Outfit] text-[#FFFCE1]">
            4 Material SKUs Tracked
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#94A0B2]">Plywood · Acrylic · MDF</span>
            <span className="px-2 py-0.5 rounded bg-[#B1FA63]/15 text-[#B1FA63] border border-[#B1FA63]/30">
              Low-Stock Alerts
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#131614] border border-[#282B24] text-left">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#94A0B2] mb-1.5">
            <span>MACHINE PRESETS</span>
            <Sliders size={13} className="text-[#B1FA63]" />
          </div>
          <div className="text-base sm:text-lg font-bold font-[Outfit] text-[#FFFCE1]">
            20 mm/s · 85% Power
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#94A0B2]">CO2 · Diode · Fiber</span>
            <span className="text-[#B1FA63]">Air Assist ON</span>
          </div>
        </div>
      </div>

      {/* Bottom Connected CAD -> Nesting -> Costing Pipeline Card */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
        <div className="md:col-span-7 rounded-xl bg-[#111412] border border-[#282B24] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-mono mb-2">
            <span className="text-[#B1FA63] font-semibold">
              VIRTUAL HONEYCOMB BED · SVG / DXF ANALYZER
            </span>
            <span className="text-[#94A0B2]">600 × 400 mm</span>
          </div>
          <svg viewBox="0 0 420 120" className="w-full h-28" aria-hidden="true">
            <rect x="4" y="4" width="412" height="112" rx="6" fill="#0C0F0D" stroke="#262A24" strokeWidth="1.2" />
            {[0, 1, 2, 3].map((col) => (
              <g key={col} transform={`translate(${26 + col * 72}, 22)`}>
                <circle cx="28" cy="38" r="26" fill="rgba(254,119,51,0.12)" stroke="#FE7733" strokeWidth="1.6" />
                <circle cx="28" cy="38" r="19" fill="none" stroke="#B1FA63" strokeWidth="1" strokeDasharray="3 2" />
                <polygon points="16,48 25,31 31,40 36,27 43,48" fill="none" stroke="#B1FA63" strokeWidth="1.2" />
              </g>
            ))}
            <rect x="318" y="18" width="84" height="84" rx="5" fill="rgba(177,250,99,0.10)" stroke="#B1FA63" strokeWidth="1.4" />
            <circle cx="360" cy="60" r="18" fill="#0C0F0D" stroke="#FE7733" strokeWidth="1.4" />
          </svg>
        </div>

        <div className="md:col-span-5 rounded-xl bg-[#131614] border border-[#282B24] p-4 flex flex-col justify-between text-left">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#FE7733]">
            Job Cost &amp; Quote Output
          </div>
          <div className="space-y-2 my-2 text-xs">
            <div className="flex items-center justify-between text-[#94A0B2]">
              <span>Sheet Usage + Runtime</span>
              <span className="font-mono text-[#FFFCE1]">Auto-Calculated</span>
            </div>
            <div className="flex items-center justify-between text-[#94A0B2]">
              <span>Electricity + Machine Wear</span>
              <span className="font-mono text-[#FFFCE1]">Included</span>
            </div>
            <div className="flex items-center justify-between text-[#94A0B2]">
              <span>Client Delivery Format</span>
              <span className="font-mono text-[#B1FA63]">PDF &amp; WhatsApp</span>
            </div>
          </div>
          <div className="pt-2 border-t border-[#232620] flex items-center justify-between text-[11px] font-mono text-[#B1FA63]">
            <span>Design → Nest → Quote</span>
            <span>Synced</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AiStudioVisual() {
  return (
    <div className="w-full h-full p-4 sm:p-7 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-[radial-gradient(circle_at_30%_35%,rgba(177,250,99,0.12),transparent_55%),radial-gradient(circle_at_80%_75%,rgba(254,119,51,0.12),transparent_50%)]">
      <div className="sm:col-span-5 space-y-3 text-left">
        <div className="p-4 rounded-xl bg-[#141715] border border-[#2A2D26]">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#B1FA63] mb-1.5 flex items-center gap-1.5">
            <Cpu size={12} />
            <span>Text-to-Vector Prompt</span>
          </div>
          <p className="text-xs sm:text-sm font-medium text-[#FFFCE1] leading-relaxed">
            &ldquo;Geometric mountain compass ornament with top hanging ring and clean cut bridges, 95 mm&rdquo;
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
          <div className="p-2.5 rounded-lg bg-[#141715] border border-[#2A2D26] text-[#FFFCE1]">
            Mode: <span className="text-[#FE7733]">Cut &amp; Engrave</span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#141715] border border-[#2A2D26] text-[#FFFCE1]">
            Export: <span className="text-[#B1FA63]">SVG · DXF</span>
          </div>
        </div>
      </div>

      <div className="sm:col-span-7 rounded-xl bg-[#0D100F] border border-[#2A2D26] relative overflow-hidden flex flex-col items-center justify-center p-5 min-h-[220px]">
        <svg viewBox="0 0 260 180" className="w-full h-48 max-h-[210px]" aria-hidden="true">
          <circle cx="130" cy="20" r="8" fill="none" stroke="#FE7733" strokeWidth="2" />
          <circle cx="130" cy="20" r="3.5" fill="none" stroke="#0066FF" strokeWidth="1.6" />
          <circle cx="130" cy="96" r="68" fill="none" stroke="#FE7733" strokeWidth="2.2" />
          <circle cx="130" cy="96" r="57" fill="none" stroke="#B1FA63" strokeWidth="1.2" strokeDasharray="4 4" />
          <path
            d="M74 122 L106 72 L124 98 L145 60 L186 122 Z"
            fill="rgba(254,119,51,0.12)"
            stroke="#FE7733"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon points="130,36 136,50 130,46 124,50" fill="#B1FA63" />
        </svg>
        <div className="w-full flex items-center justify-between text-[11px] font-mono text-[#94A0B2] pt-2 border-t border-[#1F221D]">
          <span className="text-[#FE7733]">Outer Cut Contour (Closed)</span>
          <span className="text-[#B1FA63]">Score &amp; Inner Cut Layers</span>
        </div>
      </div>
    </div>
  );
}

function ParametricCadVisual() {
  return (
    <div className="w-full h-full p-4 sm:p-7 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-[radial-gradient(circle_at_60%_40%,rgba(177,250,99,0.12),transparent_55%)]">
      <div className="sm:col-span-7 rounded-xl bg-[#0D100F] border border-[#2A2D26] p-4 flex items-center justify-center min-h-[220px]">
        <svg viewBox="0 0 300 185" className="w-full h-52" aria-hidden="true">
          {/* Isometric 3D Birdhouse CAD with 6 Neon Green Handles */}
          <polygon points="104,102 154,68 204,102 204,158 154,172 104,158" fill="#2A190C" stroke="#180D05" strokeWidth="1.4" />
          <polygon points="154,68 204,102 198,156 154,170" fill="#D5D0C6" stroke="#2B1708" strokeWidth="1.8" />
          <polygon points="104,102 154,68 154,170 110,156" fill="#BDB7AC" stroke="#2B1708" strokeWidth="1.8" />
          <polygon points="92,106 154,58 160,65 100,114" fill="#E5E0D6" stroke="#2B1708" strokeWidth="1.8" />
          <polygon points="154,58 216,106 208,114 148,65" fill="#C9C3B8" stroke="#2B1708" strokeWidth="1.8" />
          <path d="M146,59 L146,40 A8,8 0 0 1 162,40 L162,59 Z" fill="#D5D0C6" stroke="#2B1708" strokeWidth="1.6" />
          <circle cx="176" cy="122" r="15" fill="#E5E0D6" stroke="#2B1708" strokeWidth="1.6" />
          <circle cx="176" cy="122" r="9.5" fill="#1C1008" />
          {[
            { x: 124, y: 82 },
            { x: 154, y: 56 },
            { x: 176, y: 122 },
            { x: 198, y: 104 },
            { x: 154, y: 150 },
            { x: 132, y: 132 },
          ].map((g, idx) => (
            <g key={idx}>
              <circle cx={g.x} cy={g.y} r="8.5" fill="none" stroke="#B1FA63" strokeWidth="1.1" strokeDasharray="2.5 2" />
              <circle cx={g.x} cy={g.y} r="5.2" fill="#B1FA63" stroke="#0E100F" strokeWidth="1.4" />
            </g>
          ))}
        </svg>
      </div>

      <div className="sm:col-span-5 space-y-2.5 text-left">
        <div className="p-3.5 rounded-xl bg-[#141715] border border-[#2A2D26]">
          <div className="text-[10px] font-mono text-[#B1FA63] uppercase">3D Birdhouse &amp; Box CAD</div>
          <div className="text-sm font-bold text-[#FFFCE1] mt-1">
            Live 3D Dimension Handles + Kerf Offset
          </div>
          <p className="text-xs text-[#94A0B2] mt-1">
            Change sheet thickness (3 mm, 4 mm, 6 mm) and automatically recalculate every press-fit tab and slot.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-[#141715] border border-[#2A2D26] flex items-center justify-between text-xs font-mono">
          <span className="text-[#94A0B2]">1:1 Unfolded Plan</span>
          <span className="text-[#FE7733] font-bold">C01 Inner · C02 Outer</span>
        </div>
      </div>
    </div>
  );
}

function SmartNestingVisual() {
  return (
    <div className="w-full h-full p-4 sm:p-7 flex flex-col justify-between gap-4 bg-[radial-gradient(circle_at_50%_35%,rgba(177,250,99,0.11),transparent_60%)]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span className="text-[#B1FA63] font-bold flex items-center gap-1.5">
          <Layers size={14} />
          <span>SHEET LAYOUT · 1200 × 600 MM BIRCH 3MM</span>
        </span>
        <span className="px-2.5 py-1 rounded-md bg-[#141715] text-[#FFFCE1] border border-[#2C2F28]">
          Spacing: 2.0 mm · Rotation: 90° Enabled
        </span>
      </div>

      <svg viewBox="0 0 460 165" className="w-full h-44" aria-hidden="true">
        <rect x="6" y="6" width="448" height="153" rx="6" fill="#111512" stroke="#2E342D" strokeWidth="1.5" />
        <path d="M18,18 H118 V62 H96 V84 H118 V116 H18 Z" fill="rgba(177,250,99,0.16)" stroke="#B1FA63" strokeWidth="1.5" />
        <circle cx="174" cy="64" r="44" fill="rgba(254,119,51,0.16)" stroke="#FE7733" strokeWidth="1.5" />
        <circle cx="174" cy="64" r="16" fill="#111512" stroke="#0066FF" strokeWidth="1.4" />
        <polygon points="232,18 356,18 356,94 258,94 232,68" fill="rgba(177,250,99,0.14)" stroke="#B1FA63" strokeWidth="1.5" />
        <rect x="368" y="18" width="74" height="128" rx="4" fill="rgba(254,119,51,0.14)" stroke="#FE7733" strokeWidth="1.5" />
        <rect x="18" y="124" width="196" height="24" rx="4" fill="rgba(254,119,51,0.14)" stroke="#FE7733" strokeWidth="1.5" />
        <rect x="224" y="104" width="132" height="44" rx="4" fill="rgba(177,250,99,0.15)" stroke="#B1FA63" strokeWidth="1.5" />
      </svg>

      <div className="grid grid-cols-3 gap-2.5 text-left">
        <div className="p-2.5 rounded-lg bg-[#141715] border border-[#282B24]">
          <div className="text-[10px] font-mono text-[#94A0B2]">PARTS PACKED</div>
          <div className="text-sm font-bold text-[#FFFCE1] font-[Outfit]">Multi-Part Batch</div>
        </div>
        <div className="p-2.5 rounded-lg bg-[#141715] border border-[#282B24]">
          <div className="text-[10px] font-mono text-[#94A0B2]">UNIT SHEET COST</div>
          <div className="text-sm font-bold text-[#B1FA63] font-[Outfit]">Calculated Live</div>
        </div>
        <div className="p-2.5 rounded-lg bg-[#141715] border border-[#282B24]">
          <div className="text-[10px] font-mono text-[#94A0B2]">CAM OUTPUT</div>
          <div className="text-sm font-bold text-[#FE7733] font-[Outfit]">SVG &amp; DXF</div>
        </div>
      </div>
    </div>
  );
}

function DesignLibraryVisual() {
  const items = [
    {
      img: "/assets/designs/animal_bear_multilayer.webp",
      title: "6-Layer Bear Wall Art",
      meta: "SVG · DXF · PDF",
    },
    {
      img: "/assets/designs/3d_puzzle_globe.webp",
      title: "3D Mechanical Globe",
      meta: "Press-Fit SVG · DXF",
    },
    {
      img: "/assets/designs/layered_rose.webp",
      title: "5-Tier Shadowbox Rose",
      meta: "Color-Coded Layers",
    },
  ];

  return (
    <div className="w-full h-full p-4 sm:p-7 flex flex-col justify-between gap-4 bg-[radial-gradient(circle_at_top_right,rgba(254,119,51,0.14),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(177,250,99,0.09),transparent_50%)]">
      <div className="grid grid-cols-3 gap-3 sm:gap-5 flex-1 items-center">
        {items.map((item, idx) => (
          <div
            key={item.title}
            className={`rounded-xl overflow-hidden border bg-[#141614] shadow-xl text-left ${
              idx === 1 ? "border-[#FE7733]/60" : "border-[#2A2D26]"
            }`}
          >
            <div className="aspect-[4/3] overflow-hidden bg-[#0E100F]">
              <img
                src={item.img}
                alt={item.title}
                width={400}
                height={300}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-2.5 sm:p-3 bg-[#121412] border-t border-[#22251F]">
              <div className="text-[11px] sm:text-xs font-bold text-[#FFFCE1] truncate font-[Outfit]">
                {item.title}
              </div>
              <div className="text-[10px] font-mono text-[#B1FA63] mt-0.5 truncate">
                {item.meta}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#141614] border border-[#2A2D26]">
        <span className="text-xs text-[#FFFCE1] font-medium">
          Ready-to-cut commercial vector packs inside your workshop workspace
        </span>
        <span className="flex items-center gap-1.5 text-[11px] font-mono text-[#B1FA63]">
          <CheckCircle2 size={13} />
          <span>Physical Resale Included on Paid Plans</span>
        </span>
      </div>
    </div>
  );
}
