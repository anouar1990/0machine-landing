"use client";
import React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
  Layers,
  Cpu,
  TrendingUp,
  Home,
  Box,
} from "lucide-react";

/**
 * High-converting, outcome-focused Ad-Marketing Visual Stage for the Hero.
 * Replaces flat app screenshots with studio-lit physical laser-cut photography,
 * glowing SVG vector cutlines, and floating Linear/Stripe-grade KPI cards.
 */
export default function HeroVisualStage({ currentTab }) {
  return (
    <div className="relative w-full max-w-5xl mx-auto">
      <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-[#33352E] bg-[#0B0D0C] shadow-[0_30px_90px_-15px_rgba(0,0,0,0.95)] select-none">
        {/* Minimal Studio Header Bar */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-2.5 border-b border-[#22241F] bg-[#131512]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#eab308]/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]/60" />
          </div>

          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B0D0C] border border-[#282A24] text-[11px] font-mono text-[#8B95A8]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B1FA63] animate-pulse" />
            <span className="text-[#FFFCE1] font-medium truncate">
              {currentTab.path}
            </span>
          </div>

          <Link
            href={currentTab.href || "https://app.0machine.com"}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] text-[11px] font-black font-[Outfit] transition-colors"
          >
            <span>Open</span>
            <ArrowUpRight size={12} />
          </Link>
        </div>

        {/* 16:10 Ad-Marketing Visual Stage */}
        <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] bg-[#0A0C0B] overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentTab.id}
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="relative w-full h-full"
            >
              {currentTab.id === "vault" && <VaultMarketingVisual />}
              {currentTab.id === "laser-ai" && <LaserAiMarketingVisual />}
              {currentTab.id === "birdhouse-studio" && <BirdhouseMarketingVisual />}
              {currentTab.id === "nesting" && <NestingMarketingVisual />}
              {currentTab.id === "dashboard" && <DashboardMarketingVisual />}
              {currentTab.id === "box-studio" && <BoxMarketingVisual />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function VaultMarketingVisual() {
  return (
    <div className="relative w-full h-full p-4 sm:p-8 flex flex-col justify-between bg-[radial-gradient(circle_at_top_right,rgba(254,119,51,0.16),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(177,250,99,0.10),transparent_50%)]">
      {/* Physical Laser-Cut Product Grid */}
      <div className="grid grid-cols-3 gap-3 sm:gap-5 flex-1 items-center">
        {[
          {
            img: "/assets/designs/animal_bear_multilayer.webp",
            title: "6-Layer Bear Wall Art",
            profit: "$65 – $120 resale",
          },
          {
            img: "/assets/designs/3d_puzzle_globe.webp",
            title: "3D Mechanical Globe",
            profit: "$45 – $85 resale",
          },
          {
            img: "/assets/designs/layered_rose.webp",
            title: "Layered Rose Mandala",
            profit: "$35 – $70 resale",
          },
        ].map((item, idx) => (
          <div
            key={item.title}
            className={`group relative rounded-2xl overflow-hidden border border-white/10 bg-[#141614] shadow-2xl ${
              idx === 1 ? "sm:-translate-y-2 border-[#FE7733]/50" : ""
            }`}
          >
            <div className="aspect-square overflow-hidden bg-[#0E100F]">
              <img
                src={item.img}
                alt={item.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-2.5 sm:p-3.5 bg-[#121412]/95 border-t border-white/5">
              <div className="text-[11px] sm:text-xs font-bold text-[#FFFCE1] truncate">
                {item.title}
              </div>
              <div className="text-[10px] sm:text-[11px] font-mono text-[#B1FA63] mt-0.5 truncate">
                {item.profit}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Floating Outcome Pill */}
      <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#141614]/90 border border-white/10 backdrop-blur-md">
        <div className="flex items-center gap-2 text-xs text-[#FFFCE1] font-semibold">
          <Sparkles size={14} className="text-[#FE7733]" />
          <span>300,000+ Ready-to-Cut Commercial Packs</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono text-[#B1FA63]">
          <CheckCircle2 size={13} />
          <span>SVG · DXF · CDR · LightBurn C00</span>
        </div>
      </div>
    </div>
  );
}

function LaserAiMarketingVisual() {
  return (
    <div className="relative w-full h-full p-4 sm:p-8 flex flex-col justify-between bg-[radial-gradient(circle_at_30%_35%,rgba(177,250,99,0.14),transparent_55%),radial-gradient(circle_at_80%_75%,rgba(254,119,51,0.14),transparent_50%)]">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 flex-1 items-center">
        {/* Left: Prompt -> Synthesis Card */}
        <div className="sm:col-span-5 space-y-3">
          <div className="p-4 rounded-2xl bg-[#141715]/95 border border-white/10 shadow-xl">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#B1FA63] mb-1.5 flex items-center gap-1.5">
              <Cpu size={12} />
              <span>Prompt Input</span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-white">
              &ldquo;Geometric mountain compass coaster with clean cut bridges, 95mm&rdquo;
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#141715]/90 border border-[#FE7733]/35 flex items-center justify-between">
            <span className="text-xs text-gray-300 font-mono">Closed Contours</span>
            <span className="text-xs font-bold text-[#B1FA63] font-mono">100% · 0.15mm Kerf</span>
          </div>
        </div>

        {/* Right: Glowing Cut-Ready Vector Output */}
        <div className="sm:col-span-7 h-full min-h-[180px] rounded-2xl bg-[#0D100F] border border-white/10 relative overflow-hidden flex items-center justify-center p-4">
          <svg viewBox="0 0 260 180" className="w-full h-full max-h-[240px]" aria-hidden="true">
            <circle cx="130" cy="90" r="68" fill="none" stroke="#FE7733" strokeWidth="2.2" />
            <circle cx="130" cy="90" r="58" fill="none" stroke="#B1FA63" strokeWidth="1.2" strokeDasharray="4 4" />
            <path
              d="M72 114 L106 66 L124 92 L144 54 L188 114 Z"
              fill="rgba(254,119,51,0.12)"
              stroke="#FE7733"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="130,28 136,44 130,40 124,44"
              fill="#B1FA63"
            />
            <circle cx="106" cy="66" r="3" fill="#B1FA63" />
            <circle cx="144" cy="54" r="3" fill="#B1FA63" />
            <circle cx="188" cy="114" r="3" fill="#B1FA63" />
            <circle cx="72" cy="114" r="3" fill="#B1FA63" />
          </svg>
          <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-[#141715] border border-[#B1FA63]/35 text-[10px] font-mono text-[#B1FA63]">
            Synthesized in 2.1s
          </span>
        </div>
      </div>
    </div>
  );
}

function BirdhouseMarketingVisual() {
  return (
    <div className="relative w-full h-full p-4 sm:p-8 flex flex-col justify-between bg-[radial-gradient(circle_at_65%_45%,rgba(177,250,99,0.14),transparent_55%),radial-gradient(circle_at_25%_75%,rgba(254,119,51,0.12),transparent_50%)]">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 flex-1 items-center">
        <div className="sm:col-span-5 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#B1FA63]/15 border border-[#B1FA63]/35 text-[#B1FA63] text-[10px] font-mono font-bold">
            <Home size={11} />
            <span>9-PART PRESS-FIT 3D</span>
          </div>
          <h3 className="text-lg sm:text-2xl font-black font-[Outfit] text-[#FFFCE1] leading-tight">
            Drag 6 Neon 3D Handles. Export 1:1 Cut Sheet.
          </h3>
          <p className="text-xs text-[#8B95A8]">
            36 decorative hanger, roof, entrance &amp; base styles with automatic thick-wood guardrails.
          </p>
        </div>

        <div className="sm:col-span-7 h-full min-h-[190px] rounded-2xl bg-[#0D100F] border border-white/10 flex items-center justify-center p-3 relative overflow-hidden">
          <svg viewBox="0 0 280 200" className="w-full h-full max-h-[250px]" aria-hidden="true">
            {/* 3D Isometric Birdhouse Silhouette with Birch + Charred Edges */}
            <polygon points="88,88 156,52 216,88 216,158 156,174 88,158" fill="#2A190C" stroke="#180D05" strokeWidth="1.5" />
            <polygon points="156,52 216,88 210,156 156,172 156,52" fill="#D5D0C6" stroke="#2B1708" strokeWidth="2" />
            <polygon points="88,88 156,52 156,172 94,156" fill="#BDB7AC" stroke="#2B1708" strokeWidth="2" />
            {/* Roof Panels */}
            <polygon points="74,94 156,42 162,48 84,102" fill="#E5E0D6" stroke="#2B1708" strokeWidth="2" />
            <polygon points="156,42 232,94 224,102 152,48" fill="#C9C3B8" stroke="#2B1708" strokeWidth="2" />
            {/* Upper Hanger */}
            <path d="M148,44 L148,22 A8,8 0 0 1 164,22 L164,44 Z" fill="#D5D0C6" stroke="#2B1708" strokeWidth="2" />
            <circle cx="156" cy="24" r="3.5" fill="#0D100F" />
            {/* Entrance Ring */}
            <circle cx="184" cy="116" r="19" fill="#E5E0D6" stroke="#2B1708" strokeWidth="2" />
            <circle cx="184" cy="116" r="12" fill="#1C1008" />
            {/* Neon Green 3D Gizmos */}
            {[
              { x: 120, y: 66 },
              { x: 156, y: 38 },
              { x: 214, y: 92 },
              { x: 184, y: 116 },
              { x: 156, y: 148 },
              { x: 224, y: 98 },
            ].map((g, i) => (
              <g key={i}>
                <circle cx={g.x} cy={g.y} r="9" fill="none" stroke="#B1FA63" strokeWidth="1" strokeDasharray="2.5 2" opacity="0.75" />
                <circle cx={g.x} cy={g.y} r="5.5" fill="#B1FA63" stroke="#FFFFFF" strokeWidth="1.4" />
              </g>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}

function NestingMarketingVisual() {
  return (
    <div className="relative w-full h-full p-4 sm:p-8 flex flex-col justify-between bg-[radial-gradient(circle_at_50%_40%,rgba(177,250,99,0.12),transparent_60%)]">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-xs font-mono text-[#B1FA63] font-bold">
          <Layers size={14} />
          <span>TRUE-SHAPE SHEET NESTING</span>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#B1FA63]/15 border border-[#B1FA63]/35 text-[#B1FA63] text-xs font-mono font-bold">
          94.2% Sheet Yield · -35% Scrap
        </span>
      </div>

      <div className="flex-1 rounded-2xl bg-[#101311] border border-white/10 p-3 flex items-center justify-center">
        <svg viewBox="0 0 420 180" className="w-full h-full max-h-[230px]" aria-hidden="true">
          <rect x="10" y="10" width="400" height="160" rx="6" fill="#181C19" stroke="#363B34" strokeWidth="1.5" />
          {/* Tightly Packed Interlocking Parts */}
          <path d="M22,22 H112 V56 H94 V76 H112 V110 H22 Z" fill="rgba(177,250,99,0.16)" stroke="#B1FA63" strokeWidth="1.5" />
          <path d="M120,22 H210 V96 H172 V76 H152 V96 H120 Z" fill="rgba(254,119,51,0.18)" stroke="#FE7733" strokeWidth="1.5" />
          <circle cx="255" cy="60" r="36" fill="rgba(177,250,99,0.14)" stroke="#B1FA63" strokeWidth="1.5" />
          <circle cx="255" cy="60" r="14" fill="#181C19" stroke="#B1FA63" strokeWidth="1.2" />
          <polygon points="304,22 396,22 396,102 332,102 304,74" fill="rgba(254,119,51,0.16)" stroke="#FE7733" strokeWidth="1.5" />
          <rect x="22" y="118" width="142" height="40" rx="4" fill="rgba(254,119,51,0.14)" stroke="#FE7733" strokeWidth="1.5" />
          <rect x="172" y="106" width="110" height="52" rx="4" fill="rgba(177,250,99,0.14)" stroke="#B1FA63" strokeWidth="1.5" />
          <rect x="290" y="110" width="106" height="48" rx="4" fill="rgba(177,250,99,0.18)" stroke="#B1FA63" strokeWidth="1.5" />
        </svg>
      </div>
    </div>
  );
}

function DashboardMarketingVisual() {
  return (
    <div className="relative w-full h-full p-4 sm:p-8 flex flex-col justify-between bg-[radial-gradient(circle_at_25%_25%,rgba(254,119,51,0.16),transparent_55%)]">
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: "Monthly Profit", val: "$6,840", delta: "+28% margin", color: "text-[#B1FA63]" },
          { label: "Sheet Scrap Saved", val: "35%", delta: "ClipperLib Nest", color: "text-[#FE7733]" },
          { label: "Active Shop Orders", val: "18 Jobs", delta: "On Schedule", color: "text-[#FFFCE1]" },
        ].map((kpi) => (
          <div key={kpi.label} className="p-3 sm:p-4 rounded-2xl bg-[#141714] border border-white/10">
            <div className="text-[10px] sm:text-xs text-[#8B95A8]">{kpi.label}</div>
            <div className={`text-lg sm:text-2xl font-black font-[Outfit] mt-1 ${kpi.color}`}>
              {kpi.val}
            </div>
            <div className="text-[10px] font-mono text-gray-400 mt-0.5">{kpi.delta}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 sm:mt-4 flex-1 rounded-2xl bg-[#131513] border border-white/10 p-4 flex items-center justify-between gap-4 overflow-hidden">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#FE7733] font-bold">
            <TrendingUp size={14} />
            <span>WORKSHOP TELEMETRY · SYNCED</span>
          </div>
          <p className="text-xs sm:text-sm text-gray-300 max-w-md">
            Track laser runtime, plywood &amp; acrylic stock, WhatsApp client quotes, and job profitability in real time.
          </p>
        </div>
        <img
          src="/assets/hero-laser-workshop.webp"
          alt="Laser workshop cutting precision parts"
          className="hidden sm:block w-44 h-28 rounded-xl object-cover border border-white/10 shrink-0"
        />
      </div>
    </div>
  );
}

function BoxMarketingVisual() {
  return (
    <div className="relative w-full h-full p-4 sm:p-8 flex flex-col justify-between bg-[radial-gradient(circle_at_60%_45%,rgba(254,119,51,0.16),transparent_55%)]">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 flex-1 items-center">
        <div className="sm:col-span-5 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FE7733]/15 border border-[#FE7733]/35 text-[#FE7733] text-[10px] font-mono font-bold">
            <Box size={11} />
            <span>PARAMETRIC FINGER JOINTS</span>
          </div>
          <h3 className="text-lg sm:text-2xl font-black font-[Outfit] text-[#FFFCE1] leading-tight">
            Snap-Fit Laser Boxes in 10 Seconds.
          </h3>
          <p className="text-xs text-[#8B95A8]">
            Auto kerf compensation, open/hinged/sliding lids, live 3D folding &amp; AutoCAD R12 DXF.
          </p>
        </div>

        <div className="sm:col-span-7 h-full min-h-[190px] rounded-2xl bg-[#0D100F] border border-white/10 flex items-center justify-center p-4">
          <svg viewBox="0 0 260 180" className="w-full h-full max-h-[230px]" aria-hidden="true">
            <polygon points="60,74 130,38 200,74 130,110" fill="#E4DFD5" stroke="#2B1708" strokeWidth="2" />
            <polygon points="60,74 130,110 130,158 60,122" fill="#BDB7AC" stroke="#2B1708" strokeWidth="2" />
            <polygon points="200,74 130,110 130,158 200,122" fill="#D5D0C6" stroke="#2B1708" strokeWidth="2" />
            {/* Dimension Callout */}
            <line x1="60" y1="134" x2="130" y2="170" stroke="#FE7733" strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="130" y1="170" x2="200" y2="134" stroke="#B1FA63" strokeWidth="1.5" strokeDasharray="3 3" />
          </svg>
        </div>
      </div>
    </div>
  );
}
