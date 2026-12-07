"use client";
import { ArrowRight } from "lucide-react";
import AppLink from "./AppLink";

const WORKFLOW_STEPS = [
  {
    step: "01",
    stage: "IDEA",
    layer: "Workspace Intake",
    module: "Projects & Client Brief",
    detail:
      "Log a client request or product concept with target dimensions, quantity, deadline, and preferred sheet material.",
  },
  {
    step: "02",
    stage: "DESIGN",
    layer: "Create & Produce",
    module: "LaserAI · 3D CAD · Vault",
    detail:
      "Generate closed vectors from text, build a press-fit 3D enclosure, or pull a commercial SVG/DXF pack from the library.",
  },
  {
    step: "03",
    stage: "NEST",
    layer: "Create & Produce",
    module: "True-Shape & Sheet Nesting",
    detail:
      "Pack parts onto your laser bed size with kerf spacing to determine exact sheet quantities and per-unit material cost.",
  },
  {
    step: "04",
    stage: "PRODUCE",
    layer: "Run Your Workshop",
    module: "Machine Presets & Kanban",
    detail:
      "Load saved Cut / Score / Engrave settings for your laser, run the active production timer, and deduct used sheets.",
  },
  {
    step: "05",
    stage: "QUOTE",
    layer: "Run Your Workshop",
    module: "Cost Calculator & Quotes",
    detail:
      "Combine sheet cost, runtime, electricity, machine wear, and labor into an itemized PDF quote or 1-click WhatsApp invoice.",
  },
  {
    step: "06",
    stage: "TRACK PROFIT",
    layer: "Run Your Workshop",
    module: "Workshop Hub & Orders",
    detail:
      "Record order delivery, monitor pending client balances, and see real net margin across completed jobs.",
  },
];

export default function ConnectedWorkflowSection() {
  return (
    <section
      id="workflow"
      className="relative py-16 sm:py-24 bg-[#0E100F] border-b border-[#232520]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="max-w-3xl mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#2C2E28] bg-[#141513] mb-4">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
              One Connected Ecosystem
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.1] tracking-[-0.025em] mb-4">
            Everything Works Together.
          </h2>
          <p className="text-base sm:text-lg text-[#94A0B2] leading-relaxed">
            Most workshops stitch together separate vector generators, box scripts, spreadsheets, and invoice templates. 0Machine connects creative file preparation directly to sheet costing, floor production, and client billing.
          </p>
        </div>

        {/* Visual Pipeline Rail */}
        <div
          aria-label="Connected workshop workflow sequence"
          className="rounded-xl border border-[#262823] bg-[#121412] p-3.5 sm:p-4 mb-6 overflow-x-auto"
        >
          <div className="flex items-center justify-between min-w-[640px] gap-2">
            {WORKFLOW_STEPS.map((s, idx) => (
              <div key={s.stage} className="flex items-center gap-2 flex-1">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#171916] border border-[#2C2E28] w-full justify-center">
                  <span className="text-[11px] font-mono text-[#FE7733] font-bold">
                    {s.step}
                  </span>
                  <span className="text-xs font-mono font-bold tracking-wider text-[#FFFCE1]">
                    {s.stage}
                  </span>
                </div>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <ArrowRight
                    size={15}
                    className="text-[#B1FA63] flex-shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 6 Connected Stage Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
          {WORKFLOW_STEPS.map((item) => {
            const isCreative = item.layer === "Create & Produce";
            return (
              <div
                key={item.stage}
                className="rounded-xl border border-[#262823] bg-[#131513] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-mono font-bold text-[#FE7733]">
                      STEP {item.step} · {item.stage}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                        isCreative
                          ? "bg-[#B1FA63]/10 border-[#B1FA63]/30 text-[#B1FA63]"
                          : "bg-[#FE7733]/10 border-[#FE7733]/30 text-[#FFA266]"
                      }`}
                    >
                      {item.layer}
                    </span>
                  </div>
                  <h3 className="text-base font-bold font-[Outfit] text-[#FFFCE1] mb-1.5">
                    {item.module}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#94A0B2] leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Ecosystem Bridge Summary */}
        <div className="rounded-2xl border border-[#2C2E28] bg-[#141614] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <h3 className="text-lg sm:text-xl font-bold font-[Outfit] text-[#FFFCE1]">
              Creative files inform operational numbers automatically.
            </h3>
            <p className="text-sm text-[#94A0B2] leading-relaxed">
              Drop an SVG or DXF onto the analyzer or nest a batch onto a sheet to carry real cut lengths, runtimes, and material usage directly into your job quote.
            </p>
          </div>
          <AppLink
            trackSignupStart
            signupSource="connected_workflow_cta"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-xl bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-bold text-sm font-[Outfit] transition-colors flex-shrink-0"
          >
            <span>Start Free</span>
            <ArrowRight size={15} aria-hidden="true" />
          </AppLink>
        </div>
      </div>
    </section>
  );
}
