"use client";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Kanban,
  Package,
  Sliders,
  FolderKanban,
  FileText,
  Calculator,
  Users,
  Clock,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";
import AppLink from "./AppLink";
import { observeSectionView } from "../lib/analytics";

const PRIMARY_OS_MODULES = [
  {
    id: "hub",
    title: "Workshop Hub",
    icon: LayoutDashboard,
    route: "app.0machine.com/dashboard",
    summary:
      "Track active jobs, material stock status, client orders, and instant SVG/DXF cut-time analysis from one command screen.",
    caption:
      "Workshop Hub pairs daily operational status with a drop-zone SVG/DXF cut-length and runtime analyzer.",
  },
  {
    id: "production",
    title: "Production Kanban",
    icon: Kanban,
    route: "app.0machine.com/production",
    summary:
      "Run today's laser floor with queued, active, and completed lanes, live cutting timers, and operator completion updates.",
    caption:
      "Production Kanban keeps machine operators and order deadlines aligned from job intake through final cut completion.",
  },
  {
    id: "materials",
    title: "Inventory and Materials",
    icon: Package,
    route: "app.0machine.com/materials",
    summary:
      "Monitor plywood, acrylic, MDF, and metal sheet counts, dimensions, unit costs, and low-stock reorder alerts.",
    caption:
      "Material Stock tracks full sheets, thicknesses, supplier unit costs, and low-stock flags before jobs stall.",
  },
  {
    id: "presets",
    title: "Machine Presets",
    icon: Sliders,
    route: "app.0machine.com/presets",
    summary:
      "Save tested speed, power, frequency, pass count, and air-assist settings across CO2, diode, and fiber machines.",
    caption:
      "Machine Presets recall verified Cut, Score, and Engrave parameters per material thickness without repeat test waste.",
  },
];

const SECONDARY_OS_MODULES = [
  {
    title: "Projects and Jobs",
    icon: FolderKanban,
    desc: "Group design files, target materials, machine runtime, and delivery notes inside structured job records.",
  },
  {
    title: "Quotes and Invoices",
    icon: FileText,
    desc: "Turn job calculations into itemized PDF quotes and client invoices with tax settings and direct WhatsApp sharing.",
  },
  {
    title: "Cost and Profit Tracking",
    icon: Calculator,
    desc: "Account for sheet consumption, laser cut time, electricity, machine wear, and labor before committing to a price.",
  },
  {
    title: "Client and Order Management",
    icon: Users,
    desc: "Keep customer contact details, order history, due dates, and pending payment balances organized in one ledger.",
  },
];

function WorkshopGraphicCanvas({ id }) {
  if (id === "production") {
    return (
      <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between gap-4 bg-[radial-gradient(circle_at_50%_35%,rgba(177,250,99,0.10),transparent_60%)]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
          {[
            {
              lane: "QUEUED",
              accent: "text-amber-400 border-amber-400/25 bg-amber-400/10",
              jobs: [
                { name: "Acrylic Signage Box", spec: "Clear 4mm · 12 pcs" },
                { name: "Walnut Brand Tags", spec: "Walnut 3mm · 50 pcs" },
              ],
            },
            {
              lane: "CUTTING NOW",
              accent: "text-[#FE7733] border-[#FE7733]/35 bg-[#FE7733]/10",
              jobs: [
                { name: "Custom Coaster Set", spec: "Birch 3mm · 50 pcs" },
                { name: "3D Birdhouse Batch", spec: "Basswood 3mm · 15 pcs" },
              ],
            },
            {
              lane: "COMPLETED",
              accent: "text-[#B1FA63] border-[#B1FA63]/30 bg-[#B1FA63]/10",
              jobs: [
                { name: "Architectural Model", spec: "MDF 6mm · Ready" },
                { name: "Layered Wall Clock", spec: "Birch 4mm · Ready" },
              ],
            },
          ].map((col) => (
            <div
              key={col.lane}
              className="rounded-xl bg-[#131614] border border-[#282B24] p-3.5 flex flex-col gap-2.5"
            >
              <span
                className={`self-start px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${col.accent}`}
              >
                {col.lane}
              </span>
              {col.jobs.map((job) => (
                <div
                  key={job.name}
                  className="p-2.5 rounded-lg bg-[#0C0E0D] border border-[#22251F]"
                >
                  <div className="text-xs font-bold text-[#FFFCE1] font-[Outfit]">
                    {job.name}
                  </div>
                  <div className="text-[11px] font-mono text-[#8B95A8] mt-0.5">
                    {job.spec}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#131614] border border-[#282B24] text-xs font-mono">
          <span className="flex items-center gap-1.5 text-[#FE7733]">
            <Clock size={13} />
            <span>Active Operator Cut Timer · Pause / Complete Controls</span>
          </span>
          <span className="text-[#B1FA63]">Synced with Order Status</span>
        </div>
      </div>
    );
  }

  if (id === "materials") {
    const rows = [
      {
        mat: "Baltic Birch Plywood · 3.0 mm",
        size: "600 × 400 mm · Full Sheets & Off-Cuts",
        status: "In Stock",
        ok: true,
      },
      {
        mat: "Clear Cast Acrylic · 4.0 mm",
        size: "600 × 300 mm · Protective Masked",
        status: "In Stock",
        ok: true,
      },
      {
        mat: "MDF Laser Core · 6.0 mm",
        size: "1200 × 600 mm · Structural Panels",
        status: "In Stock",
        ok: true,
      },
      {
        mat: "Anodized Aluminum · 1.5 mm",
        size: "500 × 300 mm · Engraving Blanks",
        status: "Low Stock Alert",
        ok: false,
      },
    ];

    return (
      <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between gap-3 bg-[radial-gradient(circle_at_25%_25%,rgba(254,119,51,0.11),transparent_55%)]">
        <div className="space-y-2.5">
          {rows.map((row) => (
            <div
              key={row.mat}
              className="p-3.5 rounded-xl bg-[#131614] border border-[#282B24] flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-[#FFFCE1] font-[Outfit] truncate">
                  {row.mat}
                </div>
                <div className="text-[11px] font-mono text-[#8B95A8] truncate">
                  {row.size}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold flex-shrink-0 border ${
                  row.ok
                    ? "bg-[#B1FA63]/15 text-[#B1FA63] border-[#B1FA63]/30"
                    : "bg-[#FE7733]/15 text-[#FE7733] border-[#FE7733]/35"
                }`}
              >
                {row.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (id === "presets") {
    const presets = [
      {
        name: "3mm Birch Plywood — Clean Through-Cut",
        machine: "CO2 Laser Profile",
        mode: "CUT",
        speed: "20 mm/s",
        power: "85%",
        passes: "1 Pass · Air ON",
      },
      {
        name: "3mm Basswood — Diode Vector Cut",
        machine: "20W Optical Diode Profile",
        mode: "CUT",
        speed: "8 mm/s",
        power: "95%",
        passes: "1 Pass · Air ON",
      },
      {
        name: "Anodized Aluminum — Fine Mark",
        machine: "Fiber / IR Profile",
        mode: "ENGRAVE",
        speed: "600 mm/s",
        power: "45%",
        passes: "1 Pass · Crosshatch",
      },
    ];

    return (
      <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between gap-3 bg-[radial-gradient(circle_at_75%_30%,rgba(177,250,99,0.11),transparent_55%)]">
        <div className="space-y-2.5">
          {presets.map((p) => (
            <div
              key={p.name}
              className="p-3.5 rounded-xl bg-[#131614] border border-[#282B24] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs sm:text-sm font-bold text-[#FFFCE1] font-[Outfit]">
                  {p.name}
                </div>
                <span className="px-2 py-0.5 rounded bg-[#FE7733]/15 border border-[#FE7733]/35 text-[10px] font-mono font-bold text-[#FE7733]">
                  {p.mode}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono">
                <div className="px-2.5 py-1.5 rounded bg-[#0C0E0D] border border-[#22251F] text-[#FFFCE1]">
                  Speed: <span className="text-[#B1FA63]">{p.speed}</span>
                </div>
                <div className="px-2.5 py-1.5 rounded bg-[#0C0E0D] border border-[#22251F] text-[#FFFCE1]">
                  Power: <span className="text-[#FE7733]">{p.power}</span>
                </div>
                <div className="px-2.5 py-1.5 rounded bg-[#0C0E0D] border border-[#22251F] text-[#94A0B2] truncate">
                  {p.passes}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default: Workshop Hub
  return (
    <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between gap-4 bg-[radial-gradient(circle_at_25%_20%,rgba(254,119,51,0.13),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(177,250,99,0.09),transparent_50%)]">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: "Projects", state: "Active & Queued", accent: "text-[#FFFCE1]" },
          { label: "Materials", state: "Sheets & Off-Cuts", accent: "text-[#B1FA63]" },
          { label: "Quotes", state: "PDF & WhatsApp", accent: "text-[#FE7733]" },
          { label: "Clients", state: "Order History", accent: "text-[#FFFCE1]" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-3.5 rounded-xl bg-[#131614] border border-[#282B24]"
          >
            <div className="text-[10px] font-mono uppercase text-[#8B95A8]">
              {kpi.label}
            </div>
            <div className={`text-xs sm:text-sm font-bold font-[Outfit] mt-1 ${kpi.accent}`}>
              {kpi.state}
            </div>
          </div>
        ))}
      </div>

      {/* Drop-Zone SVG/DXF Cut Simulation Graphic */}
      <div className="rounded-xl bg-[#111412] border border-[#282B24] p-4 space-y-3">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-[#B1FA63] font-semibold">
            INSTANT LASER ANALYZER · DROP SVG OR DXF
          </span>
          <span className="text-[#94A0B2]">Cut · Score · Runtime</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-6 rounded-lg bg-[#0B0D0C] border border-[#22251F] p-3 flex items-center justify-center">
            <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
              <circle cx="62" cy="48" r="34" fill="none" stroke="#FE7733" strokeWidth="1.8" />
              <circle cx="62" cy="48" r="14" fill="none" stroke="#0066FF" strokeWidth="1.5" />
              <rect x="116" y="16" width="84" height="64" rx="6" fill="rgba(177,250,99,0.10)" stroke="#B1FA63" strokeWidth="1.6" />
              <line x1="128" y1="34" x2="188" y2="34" stroke="#B1FA63" strokeWidth="1.2" strokeDasharray="3 2" />
              <line x1="128" y1="48" x2="188" y2="48" stroke="#B1FA63" strokeWidth="1.2" strokeDasharray="3 2" />
              <line x1="128" y1="62" x2="188" y2="62" stroke="#B1FA63" strokeWidth="1.2" strokeDasharray="3 2" />
            </svg>
          </div>
          <div className="sm:col-span-6 grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-[#141715] border border-[#262922]">
              <div className="text-[10px] text-[#8B95A8]">PATH LENGTH</div>
              <div className="text-sm font-bold text-[#FFFCE1] mt-0.5">Measured</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#141715] border border-[#262922]">
              <div className="text-[10px] text-[#8B95A8]">MACHINE TIME</div>
              <div className="text-sm font-bold text-[#B1FA63] mt-0.5">Simulated</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#141715] border border-[#262922]">
              <div className="text-[10px] text-[#8B95A8]">SHEET COST</div>
              <div className="text-sm font-bold text-[#FFFCE1] mt-0.5">Per mm²</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#141715] border border-[#262922]">
              <div className="text-[10px] text-[#8B95A8]">QUOTE READY</div>
              <div className="text-sm font-bold text-[#FE7733] mt-0.5">1-Click PDF</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WorkshopOsSection() {
  const sectionRef = useRef(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const activeModule = PRIMARY_OS_MODULES[selectedIdx];

  useEffect(() => {
    return observeSectionView(sectionRef.current, "workshop_section_view", {
      section: "complete_workshop_os",
    });
  }, []);

  return (
    <section
      id="workshop-os"
      ref={sectionRef}
      className="relative py-16 sm:py-24 bg-[#0B0C0B] border-b border-[#232520]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="max-w-3xl mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#2C2E28] bg-[#141513] mb-4">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
              Layer 01 — Run Your Workshop
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.1] tracking-[-0.025em] mb-4">
            Your Entire Laser Workshop. One Visual OS.
          </h2>
          <p className="text-base sm:text-lg text-[#94A0B2] leading-relaxed">
            From incoming orders to finished products, manage the essential parts of your workshop from one connected workspace.
          </p>
        </div>

        {/* Primary Hierarchy: 4 Core Modules + Graphic UI Bento Canvas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch mb-10">
          <div
            className="lg:col-span-5 flex flex-col gap-2.5"
            role="tablist"
            aria-label="Workshop OS core views"
          >
            {PRIMARY_OS_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={mod.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedIdx(idx)}
                  className={`w-full text-left rounded-xl p-4 sm:p-5 border transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#151714] border-[#FE7733] shadow-lg shadow-black/30"
                      : "bg-[#121412] border-[#232520] hover:border-[#363931]"
                  }`}
                >
                  <div className="flex items-center gap-3 mb-1.5">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center border flex-shrink-0 ${
                        isSelected
                          ? "bg-[#FE7733]/15 border-[#FE7733]/40 text-[#FE7733]"
                          : "bg-[#181A17] border-[#2A2C26] text-[#94A0B2]"
                      }`}
                    >
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <h3 className="text-base sm:text-lg font-bold font-[Outfit] text-[#FFFCE1]">
                      {mod.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-[#94A0B2] leading-relaxed pl-11">
                    {mod.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Graphic UI Stage */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="rounded-2xl border border-[#2C2E28] bg-[#101210] overflow-hidden shadow-xl shadow-black/40 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#131512] border-b border-[#232520]">
                <span className="text-xs font-mono text-[#94A0B2] truncate">
                  {activeModule.route}
                </span>
                <AppLink
                  trackSignupStart
                  signupSource={`workshop_os_${activeModule.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#FE7733] hover:text-[#FF955E] font-[Outfit]"
                >
                  <span>Start Free</span>
                  <ArrowUpRight size={13} />
                </AppLink>
              </div>

              <div className="flex-1 min-h-[290px]">
                <WorkshopGraphicCanvas id={activeModule.id} />
              </div>

              <div className="px-4 sm:px-5 py-3 bg-[#121412] border-t border-[#232520] text-xs sm:text-sm text-[#94A0B2]">
                {activeModule.caption}
              </div>
            </div>
          </div>
        </div>

        {/* Secondary Hierarchy: 4 Connected Financial & Client Modules */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {SECONDARY_OS_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.title}
                className="rounded-xl border border-[#232520] bg-[#121412] p-5"
              >
                <div className="w-8 h-8 rounded-lg bg-[#181A17] border border-[#2A2C26] text-[#B1FA63] flex items-center justify-center mb-3">
                  <Icon size={16} aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold font-[Outfit] text-[#FFFCE1] mb-1.5">
                  {mod.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#8B95A8] leading-relaxed">
                  {mod.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* Consistent Section CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-[#1E201C]">
          <p className="text-sm text-[#94A0B2]">
            Start organizing orders, material stock, presets, and job costing in one place.
          </p>
          <AppLink
            trackSignupStart
            signupSource="workshop_os_section"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-bold text-sm font-[Outfit] transition-colors flex-shrink-0"
          >
            <span>Start Free</span>
            <ArrowRight size={15} aria-hidden="true" />
          </AppLink>
        </div>
      </div>
    </section>
  );
}
