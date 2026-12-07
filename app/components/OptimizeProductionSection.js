"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { Layers, Scissors, Sliders, Kanban, ArrowRight, Check } from "lucide-react";
import AppLink from "./AppLink";
import { observeSectionView } from "../lib/analytics";

const PRODUCTION_PILLARS = [
  {
    icon: Layers,
    title: "True-Shape & Sheet Nesting",
    desc: "Pack parts onto standard beds (600×400 mm, 1200×600 mm, A3, A4) or custom sheet dimensions with configurable kerf spacing and 90-degree rotation.",
  },
  {
    icon: Scissors,
    title: "Cut / Score / Engrave Workflows",
    desc: "Keep inner cutouts, score lines, and raster/vector engraving separated on color-coded layers so parts do not shift mid-cut.",
  },
  {
    icon: Sliders,
    title: "Saved Machine Presets",
    desc: "Store verified speed, power, pass count, and air-assist settings per material and laser tube/module to avoid wasted calibration sheets.",
  },
  {
    icon: Kanban,
    title: "Connected Production Queue",
    desc: "See exact sheet quantities required, per-part material cost, and active work-floor cutting status before committing stock.",
  },
];

export default function OptimizeProductionSection() {
  const sectionRef = useRef(null);

  useEffect(() => {
    return observeSectionView(sectionRef.current, "nesting_section_view", {
      section: "optimize_production",
    });
  }, []);

  return (
    <section
      id="optimize-production"
      ref={sectionRef}
      className="relative py-16 sm:py-24 bg-[#0B0C0B] border-b border-[#232520]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center mb-12">
          {/* Left Narrative */}
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#2C2E28] bg-[#141513]">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#B1FA63]">
                Material &amp; Floor Efficiency
              </span>
            </div>

            <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.1] tracking-[-0.025em]">
              Waste Less Material. Produce More Efficiently.
            </h2>

            <p className="text-base text-[#94A0B2] leading-relaxed">
              Prepare jobs, optimize sheet usage, and manage production with tools built around real laser workshop workflows.
            </p>

            <div className="rounded-xl border border-[#232520] bg-[#121412] p-4 space-y-2.5">
              <p className="text-xs font-mono uppercase tracking-wider text-[#FE7733]">
                Practical Sheet Planning
              </p>
              <p className="text-xs sm:text-sm text-[#94A0B2] leading-relaxed">
                Before cutting a batch of coasters, signage, or enclosures, 0Machine calculates how many parts fit per sheet, how many sheets to pull from stock, and your true material cost per unit.
              </p>
              <ul className="space-y-1.5 pt-1">
                {[
                  "Configurable sheet width, height, margin, and part spacing in millimeters",
                  "Live calculation of parts per sheet, total sheets required, and cost per part",
                  "Multi-part SVG and DXF CAM nesting inside Workshop Pro",
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2 text-xs text-[#D6DCE8]">
                    <Check size={14} className="text-[#B1FA63] mt-0.5 flex-shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <AppLink
                trackSignupStart
                signupSource="optimize_production_cta"
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-bold text-sm font-[Outfit] transition-colors"
              >
                <span>Start Free</span>
                <ArrowRight size={15} aria-hidden="true" />
              </AppLink>

              <Link
                href="/tools/nesting"
                className="inline-flex items-center gap-2 px-4 py-3 min-h-[44px] rounded-xl border border-[#2E302A] hover:border-[#B1FA63]/60 bg-[#141513] text-xs sm:text-sm font-semibold text-[#FFFCE1] font-[Outfit] transition-colors"
              >
                <span>Try Sheet Yield Estimator</span>
              </Link>
            </div>
          </div>

          {/* Right Graphic Sheet Nesting & Layer Execution Stage */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#2C2E28] bg-[#101210] overflow-hidden shadow-xl shadow-black/40">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#141613] border-b border-[#232520]">
                <span className="text-xs font-mono text-[#B1FA63] font-semibold">
                  TRUE-SHAPE SHEET NESTING · 600 × 400 MM BIRCH 3MM
                </span>
                <span className="text-[11px] font-mono text-[#94A0B2]">
                  2.0 mm Kerf Gap · 90° Rotation
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-4 bg-[radial-gradient(circle_at_50%_40%,rgba(177,250,99,0.09),transparent_60%)]">
                {/* Graphic Sheet Packing Diagram */}
                <div className="rounded-xl bg-[#0B0D0C] border border-[#252822] p-3.5">
                  <svg viewBox="0 0 480 200" className="w-full h-48 sm:h-52" aria-hidden="true">
                    {/* Sheet Perimeter */}
                    <rect x="6" y="6" width="468" height="188" rx="5" fill="#111512" stroke="#313830" strokeWidth="1.6" />
                    {/* Nested Parts with Inner C01 (#0066FF) & Outer C02 (#FE7733) / Score (#B1FA63) */}
                    {[0, 1, 2].map((col) => (
                      <g key={`gear-${col}`} transform={`translate(${18 + col * 84}, 18)`}>
                        <rect x="0" y="0" width="76" height="76" rx="10" fill="rgba(254,119,51,0.13)" stroke="#FE7733" strokeWidth="1.6" />
                        <circle cx="38" cy="38" r="24" fill="none" stroke="#B1FA63" strokeWidth="1.1" strokeDasharray="3 2" />
                        <circle cx="38" cy="38" r="10" fill="#111512" stroke="#0066FF" strokeWidth="1.5" />
                      </g>
                    ))}
                    {/* Interlocked Bracket Polygons */}
                    <polygon
                      points="272,18 390,18 390,92 312,92 272,62"
                      fill="rgba(177,250,99,0.13)"
                      stroke="#B1FA63"
                      strokeWidth="1.6"
                    />
                    <circle cx="344" cy="54" r="12" fill="#111512" stroke="#0066FF" strokeWidth="1.5" />
                    <rect x="400" y="18" width="60" height="164" rx="5" fill="rgba(254,119,51,0.13)" stroke="#FE7733" strokeWidth="1.6" />
                    <circle cx="430" cy="48" r="9" fill="#111512" stroke="#0066FF" strokeWidth="1.4" />
                    <circle cx="430" cy="152" r="9" fill="#111512" stroke="#0066FF" strokeWidth="1.4" />

                    {/* Bottom Nested Row */}
                    <path
                      d="M18,104 H162 V144 H136 V182 H18 Z"
                      fill="rgba(177,250,99,0.14)"
                      stroke="#B1FA63"
                      strokeWidth="1.6"
                    />
                    <rect x="172" y="104" width="112" height="78" rx="6" fill="rgba(254,119,51,0.13)" stroke="#FE7733" strokeWidth="1.6" />
                    <rect x="190" y="122" width="76" height="42" rx="3" fill="#111512" stroke="#0066FF" strokeWidth="1.4" />
                    <rect x="294" y="104" width="96" height="78" rx="6" fill="rgba(177,250,99,0.12)" stroke="#B1FA63" strokeWidth="1.6" />
                  </svg>
                </div>

                {/* Cut / Score / Inner-First Legend + Live Sheet Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                  <div className="p-3 rounded-xl bg-[#141715] border border-[#262922]">
                    <div className="flex items-center gap-2 text-[#60A5FA] font-bold">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0066FF]" />
                      <span>C01 · Inner Cutouts</span>
                    </div>
                    <p className="text-[11px] text-[#8B95A8] mt-1">
                      Executed first so parts stay anchored
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#141715] border border-[#262922]">
                    <div className="flex items-center gap-2 text-[#B1FA63] font-bold">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#B1FA63]" />
                      <span>Score &amp; Engrave</span>
                    </div>
                    <p className="text-[11px] text-[#8B95A8] mt-1">
                      Alignment marks &amp; surface detail
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#141715] border border-[#262922]">
                    <div className="flex items-center gap-2 text-[#FE7733] font-bold">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FE7733]" />
                      <span>C02 · Outer Perimeter</span>
                    </div>
                    <p className="text-[11px] text-[#8B95A8] mt-1">
                      Clean final release pass
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Production Workflow Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PRODUCTION_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#232520] bg-[#121412] p-5"
              >
                <div className="w-8 h-8 rounded-lg bg-[#181A17] border border-[#2A2C26] text-[#FE7733] flex items-center justify-center mb-3">
                  <Icon size={16} aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold font-[Outfit] text-[#FFFCE1] mb-1.5">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#8B95A8] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
