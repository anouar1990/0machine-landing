"use client";
import React, { useState } from "react";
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
  TrendingUp,
  Clock,
  Flame,
} from "lucide-react";

const APP_MODULES = [
  {
    id: "dashboard",
    icon: LayoutDashboard,
    name: "Workshop Hub",
    tagline: "Live revenue, active jobs & profit margin telemetry.",
    url: "app.0machine.com/dashboard",
    chips: ["Revenue & Margin", "Client CRM", "Daily Overview"],
  },
  {
    id: "nesting",
    icon: Layers,
    name: "True-Shape Nesting",
    tagline: "Pack parts automatically and cut sheet scrap by 35%.",
    url: "app.0machine.com/nesting",
    chips: ["-35% Scrap Waste", "ClipperLib Engine", "Clean SVG Export"],
  },
  {
    id: "calculator",
    icon: Calculator,
    name: "Job Cost & Quotes",
    tagline: "Exact laser time + material math into 1-click PDF/WhatsApp quotes.",
    url: "app.0machine.com/calculator",
    chips: ["Pierce & Run Math", "PDF Invoices", "WhatsApp Quotes"],
  },
  {
    id: "production",
    icon: Activity,
    name: "Production Kanban",
    tagline: "Track every order from Pending → Cutting → Ready.",
    url: "app.0machine.com/production",
    chips: ["Live Job Timer", "Order Queue", "Operator Sync"],
  },
  {
    id: "materials",
    icon: Package,
    name: "Sheet & Off-Cut Stock",
    tagline: "Real-time plywood, acrylic & metal stock with remnant alerts.",
    url: "app.0machine.com/materials",
    chips: ["Full Sheets & Off-Cuts", "Cost per mm²", "Low-Stock Alerts"],
  },
  {
    id: "presets",
    icon: SlidersHorizontal,
    name: "Machine Presets",
    tagline: "Save tested Speed, Power & Hz settings across all your lasers.",
    url: "app.0machine.com/presets",
    chips: ["CO2 · Diode · Fiber", "Cut / Score / Engrave", "Zero Test Waste"],
  },
];

function ModuleVisualCanvas({ id }) {
  if (id === "nesting") {
    return (
      <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[radial-gradient(circle_at_50%_35%,rgba(177,250,99,0.12),transparent_60%)]">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-[#B1FA63] font-bold">SHEET 1200×600 MM</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#B1FA63]/15 text-[#B1FA63] border border-[#B1FA63]/30">
            94.2% Yield
          </span>
        </div>
        <svg viewBox="0 0 380 180" className="w-full flex-1 my-2" aria-hidden="true">
          <rect x="6" y="6" width="368" height="168" rx="6" fill="#131714" stroke="#30362F" strokeWidth="1.5" />
          <path d="M18,18 H104 V62 H86 V82 H104 V118 H18 Z" fill="rgba(177,250,99,0.18)" stroke="#B1FA63" strokeWidth="1.5" />
          <circle cx="158" cy="64" r="42" fill="rgba(254,119,51,0.18)" stroke="#FE7733" strokeWidth="1.5" />
          <circle cx="158" cy="64" r="16" fill="#131714" stroke="#FE7733" strokeWidth="1.2" />
          <polygon points="214,18 360,18 360,96 244,96 214,68" fill="rgba(177,250,99,0.14)" stroke="#B1FA63" strokeWidth="1.5" />
          <rect x="18" y="126" width="174" height="36" rx="4" fill="rgba(254,119,51,0.15)" stroke="#FE7733" strokeWidth="1.5" />
          <rect x="202" y="106" width="158" height="56" rx="4" fill="rgba(177,250,99,0.16)" stroke="#B1FA63" strokeWidth="1.5" />
        </svg>
        <div className="text-xs text-[#8B95A8]">
          Automatic polygon packing eliminates empty sheet waste before you cut.
        </div>
      </div>
    );
  }

  if (id === "calculator") {
    return (
      <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[radial-gradient(circle_at_70%_30%,rgba(254,119,51,0.14),transparent_55%)]">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-[#131614] border border-white/10">
            <div className="text-[11px] text-[#8B95A8]">Material + Laser Time</div>
            <div className="text-2xl font-black font-[Outfit] text-white mt-1">$14.20</div>
            <div className="text-[10px] font-mono text-gray-400 mt-1">18m 40s · 3mm Birch</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#131614] border border-[#B1FA63]/35">
            <div className="text-[11px] text-[#B1FA63]">Client Quote (2.5×)</div>
            <div className="text-2xl font-black font-[Outfit] text-[#B1FA63] mt-1">$35.50</div>
            <div className="text-[10px] font-mono text-[#B1FA63]/80 mt-1">+$21.30 net profit</div>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[#131614] border border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white">Quote #104 · Custom Coasters (×24)</div>
            <div className="text-[11px] text-[#8B95A8]">Ready to export as PDF or send via WhatsApp</div>
          </div>
          <span className="px-3 py-1.5 rounded-full bg-[#25D366]/15 border border-[#25D366]/35 text-[#25D366] text-[11px] font-bold shrink-0">
            1-Click WhatsApp
          </span>
        </div>
      </div>
    );
  }

  if (id === "production") {
    return (
      <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[radial-gradient(circle_at_50%_40%,rgba(177,250,99,0.10),transparent_60%)]">
        <div className="grid grid-cols-3 gap-3 flex-1 items-stretch">
          {[
            { col: "PENDING", color: "text-amber-400", items: ["Wedding Cake Topper", "50× Walnut Tags"] },
            { col: "CUTTING NOW", color: "text-[#FE7733]", items: ["3D Birdhouse Batch", "Bear Mandala 4mm"] },
            { col: "READY", color: "text-[#B1FA63]", items: ["Acrylic Sign #88", "Earring Display"] },
          ].map((lane) => (
            <div key={lane.col} className="rounded-2xl bg-[#131614] border border-white/10 p-3 flex flex-col gap-2">
              <div className={`text-[10px] font-mono font-bold ${lane.color}`}>{lane.col}</div>
              {lane.items.map((job) => (
                <div key={job} className="p-2.5 rounded-xl bg-[#0B0D0C] border border-white/5 text-[11px] font-medium text-gray-200">
                  {job}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-[#8B95A8] font-mono">
          <span className="flex items-center gap-1.5 text-[#FE7733]">
            <Clock size={13} />
            Live Operator Timer Active
          </span>
          <span>Synced to Front Desk</span>
        </div>
      </div>
    );
  }

  if (id === "materials") {
    return (
      <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[radial-gradient(circle_at_30%_30%,rgba(254,119,51,0.12),transparent_55%)]">
        <div className="space-y-2.5">
          {[
            { mat: "Baltic Birch Plywood · 3.0mm", qty: "18 full sheets · 6 off-cuts", status: "In Stock", ok: true },
            { mat: "Matte Black Cast Acrylic · 3.0mm", qty: "9 full sheets · 4 off-cuts", status: "In Stock", ok: true },
            { mat: "American Walnut Veneer · 4.0mm", qty: "2 sheets left", status: "Reorder Alert", ok: false },
          ].map((row) => (
            <div key={row.mat} className="p-3.5 rounded-2xl bg-[#131614] border border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs sm:text-sm font-bold text-white">{row.mat}</div>
                <div className="text-[11px] font-mono text-[#8B95A8]">{row.qty}</div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                  row.ok
                    ? "bg-[#B1FA63]/15 text-[#B1FA63] border border-[#B1FA63]/30"
                    : "bg-[#FE7733]/15 text-[#FE7733] border border-[#FE7733]/35"
                }`}
              >
                {row.status}
              </span>
            </div>
          ))}
        </div>
        <div className="text-xs text-[#8B95A8]">
          Automatic off-cut tracking ensures usable remnants never go to waste.
        </div>
      </div>
    );
  }

  if (id === "presets") {
    return (
      <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[radial-gradient(circle_at_60%_30%,rgba(177,250,99,0.12),transparent_55%)]">
        <div className="grid grid-cols-2 gap-3">
          {[
            { title: "60W CO2 · 3mm Birch Cut", speed: "18 mm/s", power: "65% · 18 psi", badge: "CO2" },
            { title: "20W Diode · 3mm Basswood", speed: "7 mm/s", power: "90% · 1 pass", badge: "DIODE" },
            { title: "60W CO2 · 3mm Acrylic", speed: "14 mm/s", power: "72% · Polished", badge: "CO2" },
            { title: "30W Fiber · Anodized Tag", speed: "850 mm/s", power: "45% · 40 kHz", badge: "FIBER" },
          ].map((p) => (
            <div key={p.title} className="p-3.5 rounded-2xl bg-[#131614] border border-white/10">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono text-[#B1FA63] font-bold">{p.badge}</span>
                <Flame size={12} className="text-[#FE7733]" />
              </div>
              <div className="text-xs font-bold text-white truncate">{p.title}</div>
              <div className="text-[11px] font-mono text-[#8B95A8] mt-1">
                {p.speed} · {p.power}
              </div>
            </div>
          ))}
        </div>
        <div className="text-xs text-[#8B95A8]">
          Zero burnt scrap tests — recall exact speed, power &amp; kerf per machine.
        </div>
      </div>
    );
  }

  // Default: Workshop Hub
  return (
    <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[radial-gradient(circle_at_30%_30%,rgba(254,119,51,0.16),transparent_55%)]">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Revenue", val: "$9,420", color: "text-[#FFFCE1]" },
          { label: "Net Margin", val: "68.4%", color: "text-[#B1FA63]" },
          { label: "Sheet Yield", val: "94%", color: "text-[#FE7733]" },
        ].map((s) => (
          <div key={s.label} className="p-3.5 rounded-2xl bg-[#131614] border border-white/10">
            <div className="text-[10px] font-mono text-[#8B95A8]">{s.label}</div>
            <div className={`text-xl sm:text-2xl font-black font-[Outfit] mt-1 ${s.color}`}>{s.val}</div>
          </div>
        ))}
      </div>
      <div className="my-3 flex-1 rounded-2xl bg-[#131614] border border-white/10 p-4 flex items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-mono text-[#B1FA63] font-bold">
            <TrendingUp size={13} />
            <span>WORKSHOP OS LIVE</span>
          </div>
          <p className="text-xs text-gray-300">
            Orders, material inventory, 3D/AI design tools, and profit analytics in one studio.
          </p>
        </div>
        <img
          src="/assets/designs/wall_clock.webp"
          alt="Laser cut wooden clock"
          className="hidden sm:block w-24 h-24 rounded-xl object-cover border border-white/10 shrink-0"
        />
      </div>
    </div>
  );
}

export default function InsideAppBento() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = APP_MODULES[activeIdx];

  return (
    <section
      id="features"
      className="relative py-20 sm:py-24 bg-[#0E100F] border-t border-[#2A2C27] overflow-hidden"
    >
      <div className="absolute inset-0 grid-pattern opacity-15 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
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

        {/* Interactive Module Switcher + Bespoke Visual Canvas */}
        <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-3 sm:p-5 shadow-2xl mb-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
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

            {/* Right Visual Stage (Crisp Telemetry + Vector Graphics) */}
            <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-[#2C2E28] bg-[#0B0D0C] flex flex-col min-h-[300px]">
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

              <div className="flex-1">
                <ModuleVisualCanvas id={current.id} />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 3 Bento Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="rounded-2xl bg-[#0C0E0D] border border-[#252722] p-4 space-y-2 font-mono text-xs">
              <div className="flex items-center justify-between text-gray-400">
                <span>Birch 3mm + Laser Run</span>
                <span className="text-white">$14.20</span>
              </div>
              <div className="flex items-center justify-between text-gray-400">
                <span>Markup (2.5×)</span>
                <span className="text-[#B1FA63] font-bold">+$21.30 profit</span>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <span className="text-white font-bold">Quote #104</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#25D366]/15 text-[#25D366] border border-[#25D366]/30 text-[10px] font-bold flex items-center gap-1">
                  <MessageSquare size={10} />
                  WhatsApp Sent
                </span>
              </div>
            </div>
            <div>
              <h3 className="text-lg font-bold font-[Outfit] text-[#FFFCE1]">
                Instant Quotes &amp; PDF Invoices
              </h3>
              <p className="text-xs text-[#8B95A8] mt-1">
                Calculate exact cut time, kerf &amp; margin in seconds.
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="rounded-2xl bg-[#0C0E0D] border border-[#252722] p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-[#FE7733] font-mono text-[11px] font-bold">
                <Bot size={14} />
                <span>AI Laser Expert · Built-In</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161916] border border-white/5 text-gray-300">
                &ldquo;60W CO2 on 4mm walnut: <strong className="text-[#B1FA63]">16 mm/s · 65% power · 18 psi</strong>&rdquo;
              </div>
            </div>
            <div>
              <h3 className="text-lg font-bold font-[Outfit] text-[#FFFCE1]">
                24/7 AI Laser Technician
              </h3>
              <p className="text-xs text-[#8B95A8] mt-1">
                Instant cut settings &amp; kerf diagnostics inside your workspace.
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-5 sm:p-6 flex flex-col justify-between gap-4">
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
                Design at your desk, track cuts by the laser, send quotes anywhere.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
