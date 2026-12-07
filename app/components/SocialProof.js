"use client";
import Link from "next/link";
import { FileCode2, ShieldCheck, MonitorSmartphone, Sliders, ArrowRight } from "lucide-react";

const VERIFIED_TRUST_PILLARS = [
  {
    icon: FileCode2,
    label: "Open CAD File Standards",
    title: "W3C SVG 1.1 & AutoCAD R12 DXF",
    desc: "Export clean, closed-contour vector files with color-coded Cut, Score, and Engrave layers ready for LightBurn, RDWorks (Ruida), xTool Creative Space, Glowforge, and Vectric.",
  },
  {
    icon: Sliders,
    label: "Live Browser Verification",
    title: "Test Tools Before Paying",
    desc: "Inspect live 3D parametric generators, sheet nesting calculations, job costing formulas, and interactive AI vector generation before upgrading.",
  },
  {
    icon: ShieldCheck,
    label: "Transparent Licensing & Billing",
    title: "No Lock-In · Stripe Checkout",
    desc: "Start on Free Forever without a credit card. Paid plans include physical-product commercial usage on Vault designs and can be canceled anytime.",
  },
  {
    icon: MonitorSmartphone,
    label: "Cross-Device Workspace",
    title: "Desktop, Bench Tablet & Phone",
    desc: "Prepare CAD and nesting layouts on your desktop, check presets at the laser bed, and send PDF or WhatsApp quotes from your phone browser.",
  },
];

const COMPATIBLE_WORKFLOWS = [
  "LightBurn (C00 / C01 / C02 Layers)",
  "xTool Creative Space",
  "Ruida / RDWorks",
  "Glowforge App",
  "LaserGRBL",
  "AutoCAD R12 DXF",
  "Vectric & CNC Routers",
];

export default function SocialProof() {
  return (
    <section
      id="proof"
      className="relative py-16 sm:py-24 bg-[#0E100F] border-b border-[#232520]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-3xl mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#2C2E28] bg-[#141513] mb-4">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
              Technical Proof &amp; Compatibility
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] leading-[1.1] tracking-[-0.025em] mb-4">
            Engineered Around Standard Laser Workflows.
          </h2>
          <p className="text-base text-[#94A0B2] leading-relaxed">
            0Machine works alongside the laser controller software and machines already on your shop floor — using verifiable file standards and transparent plan terms.
          </p>
        </div>

        {/* 4 Verifiable Trust Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {VERIFIED_TRUST_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#262823] bg-[#131513] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="w-8 h-8 rounded-lg bg-[#181A17] border border-[#2A2C26] text-[#B1FA63] flex items-center justify-center">
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#8B95A8]">
                      {item.label}
                    </span>
                  </div>
                  <h3 className="text-base font-bold font-[Outfit] text-[#FFFCE1] mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#94A0B2] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Verified Format & Software Strip + Live Tool Verification Link */}
        <div className="rounded-xl border border-[#232520] bg-[#121412] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-[#8B95A8] mr-1">
              Verified Export Targets:
            </span>
            {COMPATIBLE_WORKFLOWS.map((item) => (
              <span
                key={item}
                className="px-2.5 py-1 rounded-md bg-[#171916] border border-[#2A2C26] text-xs font-mono text-[#D6DCE8]"
              >
                {item}
              </span>
            ))}
          </div>

          <Link
            href="/tools"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#FE7733] hover:text-[#FF955E] font-[Outfit] flex-shrink-0"
          >
            <span>Test Free CAD Utilities</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
