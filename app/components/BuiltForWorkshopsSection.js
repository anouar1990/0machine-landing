"use client";
import { Wrench, Store, Factory, Cpu, Check } from "lucide-react";

const WORKSHOP_SEGMENTS = [
  {
    icon: Wrench,
    title: "Independent Laser Makers",
    desc: "Turn custom requests and craft-market designs into repeatable jobs with ready-to-cut 3D CAD generators, saved laser presets, and clear per-unit costing.",
  },
  {
    icon: Store,
    title: "Small Laser-Cutting Businesses",
    desc: "Replace scattered vector folders, handwritten power settings, and rough price estimates with one organized system for designs, stock, and client quotes.",
  },
  {
    icon: Factory,
    title: "Professional Workshops",
    desc: "Keep sheet inventory, multi-part nesting layouts, operator queues, and itemized client invoices structured across daily commercial orders.",
  },
  {
    icon: Cpu,
    title: "Laser & CNC Production Teams",
    desc: "Coordinate AutoCAD R12 DXF and SVG preparation, machine profiles across CO2, diode, fiber, or router beds, and order delivery schedules.",
  },
];

const PRACTICAL_OUTCOMES = [
  {
    title: "Organize jobs",
    detail: "Keep project specs, vector files, due dates, and client notes attached to every order.",
  },
  {
    title: "Reduce manual administration",
    detail: "Generate itemized PDF quotes and client invoices without rebuilding spreadsheets.",
  },
  {
    title: "Understand material and production costs",
    detail: "Factor sheet consumption, laser runtime, electricity, machine wear, and labor per piece.",
  },
  {
    title: "Prepare designs faster",
    detail: "Combine AI vector generation, parametric 3D CAD, and ready-to-cut commercial packs.",
  },
  {
    title: "Keep production organized",
    detail: "Track queued, active, and completed jobs alongside live sheet stock and low-stock flags.",
  },
  {
    title: "Improve visibility into profitability",
    detail: "See material costs, quoted totals, and pending client balances clearly across jobs.",
  },
];

export default function BuiltForWorkshopsSection() {
  return (
    <section
      id="for-workshops"
      className="relative py-16 sm:py-24 bg-[#0B0C0B] border-b border-[#232520]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-3xl mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#2C2E28] bg-[#141513] mb-4">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#B1FA63]">
              Practical Workshop Value
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.1] tracking-[-0.025em] mb-4">
            Built for the People Who Make Things.
          </h2>
          <p className="text-base sm:text-lg text-[#94A0B2] leading-relaxed">
            Whether you run one desktop laser or a multi-machine fabrication shop, 0Machine focuses on daily operational clarity rather than software complexity.
          </p>
        </div>

        {/* 4 Audience Profiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {WORKSHOP_SEGMENTS.map((seg) => {
            const Icon = seg.icon;
            return (
              <div
                key={seg.title}
                className="rounded-xl border border-[#262823] bg-[#131513] p-5 flex flex-col gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-[#181A17] border border-[#2A2C26] text-[#FE7733] flex items-center justify-center">
                  <Icon size={17} aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold font-[Outfit] text-[#FFFCE1]">
                  {seg.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#94A0B2] leading-relaxed">
                  {seg.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* 6 Practical Operational Outcomes */}
        <div className="rounded-2xl border border-[#262823] bg-[#121412] p-6 sm:p-8">
          <h3 className="text-sm font-mono font-semibold uppercase tracking-wider text-[#FFFCE1] mb-6">
            Day-to-Day Workshop Outcomes
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {PRACTICAL_OUTCOMES.map((outcome) => (
              <div key={outcome.title} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-md bg-[#B1FA63]/15 border border-[#B1FA63]/35 text-[#B1FA63] flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Check size={14} aria-hidden="true" />
                </span>
                <div>
                  <h4 className="text-sm sm:text-base font-bold font-[Outfit] text-[#FFFCE1] mb-1">
                    {outcome.title}.
                  </h4>
                  <p className="text-xs sm:text-sm text-[#8B95A8] leading-relaxed">
                    {outcome.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
