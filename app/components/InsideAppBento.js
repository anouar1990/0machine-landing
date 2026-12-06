"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Layers,
  Calculator,
  Activity,
  Package,
  SlidersHorizontal,
  LayoutDashboard,
  Sparkles,
  ArrowUpRight,
  Check,
  Smartphone,
  Monitor,
  Tablet,
  Bot,
  MessageSquare,
} from "lucide-react";

const APP_MODULES = [
  {
    id: "dashboard",
    icon: LayoutDashboard,
    name: "Workshop Hub",
    tagline: "Live revenue, active jobs & profit margin telemetry.",
    url: "app.0machine.com/dashboard",
    screenshot: "/screenshots/screenshot-dashboard.webp?v=20261201",
    chips: ["Revenue & Margin", "Client CRM", "Daily Overview"],
    accent: "#FE7733",
  },
  {
    id: "nesting",
    icon: Layers,
    name: "True-Shape Nesting",
    tagline: "Pack parts automatically and cut sheet scrap by 35%.",
    url: "app.0machine.com/nesting",
    screenshot: "/screenshots/screenshot-nesting.webp?v=20261201",
    chips: ["-35% Scrap Waste", "ClipperLib Engine", "Clean SVG Export"],
    accent: "#B1FA63",
  },
  {
    id: "calculator",
    icon: Calculator,
    name: "Job Cost & Quotes",
    tagline: "Exact laser time + material math into 1-click PDF/WhatsApp quotes.",
    url: "app.0machine.com/calculator",
    screenshot: "/screenshots/screenshot-calculator.webp?v=20261201",
    chips: ["Pierce & Run Math", "PDF Invoices", "WhatsApp Quotes"],
    accent: "#FE7733",
  },
  {
    id: "production",
    icon: Activity,
    name: "Production Kanban",
    tagline: "Track every order from Pending → Cutting → Ready.",
    url: "app.0machine.com/production",
    screenshot: "/screenshots/screenshot-production.webp?v=20261201",
    chips: ["Live Job Timer", "Order Queue", "Operator Sync"],
    accent: "#B1FA63",
  },
  {
    id: "materials",
    icon: Package,
    name: "Sheet & Off-Cut Stock",
    tagline: "Real-time plywood, acrylic & metal stock with remnant alerts.",
    url: "app.0machine.com/materials",
    screenshot: "/screenshots/screenshot-materials.webp?v=20261201",
    chips: ["Full Sheets & Off-Cuts", "Cost per mm²", "Low-Stock Alerts"],
    accent: "#FE7733",
  },
  {
    id: "presets",
    icon: SlidersHorizontal,
    name: "Machine Presets",
    tagline: "Save tested Speed, Power & Hz settings across all your lasers.",
    url: "app.0machine.com/presets",
    screenshot: "/screenshots/screenshot-presets.webp?v=20261201",
    chips: ["CO2 · Diode · Fiber", "Cut / Score / Engrave", "Zero Test Waste"],
    accent: "#B1FA63",
  },
];

export default function InsideAppBento() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = APP_MODULES[activeIdx];

  return (
    <section
      id="features"
      className="relative py-20 sm:py-28 bg-[#0E100F] border-t border-[#2A2C27] overflow-hidden"
    >
      <div className="absolute inset-0 grid-pattern opacity-15 pointer-events-none" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[680px] h-[420px] bg-[#FE7733]/6 rounded-full blur-[130px] pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        {/* Minimal Luxury Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 sm:mb-12">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#141513] border border-[#383A33] text-[#B1FA63] text-[11px] font-mono font-bold uppercase tracking-widest mb-3">
              <Sparkles size={12} />
              <span>Inside app.0machine.com</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.03em] leading-[1.04]">
              Your Entire Laser Workshop.{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FE7733] to-[#FFA266]">
                One Visual OS.
              </span>
            </h2>
          </div>

          <a
            href="https://app.0machine.com"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#171916] hover:bg-[#20231E] border border-[#383A33] hover:border-[#B1FA63]/60 text-xs font-bold text-[#FFFCE1] transition-all self-start md:self-auto"
          >
            <span>Open Full Workshop App</span>
            <ArrowUpRight size={14} className="text-[#B1FA63]" />
          </a>
        </div>

        {/* MAIN INTERACTIVE APP OS TOUR CARD */}
        <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-3 sm:p-5 shadow-2xl mb-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            {/* Left Module Selector (6 Real App Screens — Crisp 1-Line Captions) */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-2">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                {APP_MODULES.map((mod, idx) => {
                  const Icon = mod.icon;
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`text-left p-3 sm:p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                        active
                          ? "bg-[#1B1E1A] border-[#FE7733] shadow-lg shadow-[#FE7733]/10"
                          : "bg-[#0E100F]/70 hover:bg-[#171916] border-[#262822] text-[#8B95A8]"
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          active
                            ? "bg-[#FE7733]/15 border-[#FE7733]/40 text-[#FE7733]"
                            : "bg-[#141513] border-[#2C2E28] text-[#8B95A8]"
                        }`}
                      >
                        <Icon size={17} />
                      </div>
                      <div className="min-w-0">
                        <div
                          className={`text-xs sm:text-sm font-bold font-[Outfit] truncate ${
                            active ? "text-[#FFFCE1]" : "text-gray-300"
                          }`}
                        >
                          {mod.name}
                        </div>
                        <p className="hidden lg:block text-xs text-[#8B95A8] mt-0.5 line-clamp-1">
                          {mod.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Module Micro-Chips */}
              <div className="hidden lg:flex flex-wrap items-center gap-1.5 pt-2 px-1">
                {current.chips.map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[#B1FA63] bg-[#B1FA63]/10 border border-[#B1FA63]/25 px-2.5 py-1 rounded-full"
                  >
                    <Check size={11} />
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            {/* Right Live Screen Frame */}
            <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-[#2C2E28] bg-[#0B0D0C] flex flex-col">
              {/* Window Chrome */}
              <div className="px-4 py-2.5 bg-[#161815] border-b border-[#262822] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
                </div>
                <div className="px-3 py-0.5 rounded-full bg-[#0E100F] border border-[#282A24] text-[11px] font-mono text-[#FFFCE1] truncate">
                  {current.url}
                </div>
                <a
                  href="https://app.0machine.com"
                  className="text-[11px] font-bold text-[#FE7733] hover:text-[#FFA266] flex items-center gap-0.5"
                >
                  <span>Try Live</span>
                  <ArrowUpRight size={13} />
                </a>
              </div>

              {/* Screenshot */}
              <div className="relative aspect-[16/10] w-full bg-[#0B0D0C] overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={current.id}
                    src={current.screenshot}
                    alt={`${current.name} inside 0Machine`}
                    initial={{ opacity: 0, scale: 0.99 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    loading="lazy"
                    className="w-full h-full object-cover object-top"
                  />
                </AnimatePresence>
              </div>

              {/* Mobile Caption Strip */}
              <div className="lg:hidden px-4 py-3 bg-[#141613] border-t border-[#262822] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-gray-300">{current.tagline}</span>
                <div className="flex flex-wrap gap-1.5">
                  {current.chips.map((chip) => (
                    <span
                      key={chip}
                      className="text-[10px] font-mono text-[#B1FA63] bg-[#B1FA63]/10 border border-[#B1FA63]/25 px-2 py-0.5 rounded-full"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM 3-COLUMN VISUAL BENTO HIGHLIGHTS (Zero Text Walls) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {/* Bento 1: Instant Quote & WhatsApp Billing */}
          <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="rounded-2xl bg-[#0C0E0D] border border-[#252722] p-4 space-y-2.5 font-mono text-xs">
              <div className="flex items-center justify-between text-gray-400">
                <span>Birch 3mm + Laser Run</span>
                <span className="text-white">$14.20</span>
              </div>
              <div className="flex items-center justify-between text-gray-400">
                <span>Markup (2.5×)</span>
                <span className="text-[#B1FA63] font-bold">+$21.30 profit</span>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <span className="text-white font-bold">Client Quote #104</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#25D366]/15 text-[#25D366] border border-[#25D366]/30 text-[10px] font-bold flex items-center gap-1">
                  <MessageSquare size={10} />
                  Sent via WhatsApp
                </span>
              </div>
            </div>
            <div>
              <h3 className="text-lg font-bold font-[Outfit] text-[#FFFCE1]">
                Instant Quotes &amp; PDF Invoices
              </h3>
              <p className="text-xs text-[#8B95A8] mt-1">
                Stop underpricing jobs. Calculate exact cut time, kerf &amp; margin in seconds.
              </p>
            </div>
          </div>

          {/* Bento 2: AI Laser Expert Assistant */}
          <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="rounded-2xl bg-[#0C0E0D] border border-[#252722] p-4 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 text-[#FE7733] font-mono text-[11px] font-bold">
                <Bot size={14} />
                <span>AI Laser Expert · Built-In</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161916] border border-white/5 text-gray-300">
                &ldquo;60W CO2 on 4mm walnut: <strong className="text-[#B1FA63]">16 mm/s · 65% power · 18 psi air assist</strong>&rdquo;
              </div>
            </div>
            <div>
              <h3 className="text-lg font-bold font-[Outfit] text-[#FFFCE1]">
                24/7 AI Laser Technician
              </h3>
              <p className="text-xs text-[#8B95A8] mt-1">
                Instant cut settings, kerf troubleshooting &amp; lens diagnostics inside your workspace.
              </p>
            </div>
          </div>

          {/* Bento 3: Synced Across Desktop, Tablet & Phone */}
          <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="rounded-2xl bg-[#0C0E0D] border border-[#252722] p-4 flex items-center justify-around">
              {[
                { icon: Monitor, label: "Desktop CAD" },
                { icon: Tablet, label: "Shop Tablet" },
                { icon: Smartphone, label: "Mobile Quotes" },
              ].map((d) => {
                const DIcon = d.icon;
                return (
                  <div key={d.label} className="flex flex-col items-center gap-1.5">
                    <div className="w-10 h-10 rounded-xl bg-[#171A17] border border-[#2F322B] flex items-center justify-center text-[#B1FA63]">
                      <DIcon size={18} />
                    </div>
                    <span className="text-[10px] font-mono text-gray-400">{d.label}</span>
                  </div>
                );
              })}
            </div>
            <div>
              <h3 className="text-lg font-bold font-[Outfit] text-[#FFFCE1]">
                Desktop, Shop Tablet &amp; Mobile
              </h3>
              <p className="text-xs text-[#8B95A8] mt-1">
                Design at your desk, track cuts by the laser, and send client quotes on your phone.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
