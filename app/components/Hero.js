"use client";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import AppLink from "./AppLink";
import HeroVisualStage from "./HeroVisualStage";
import { trackEvent } from "../lib/analytics";

const CAPABILITY_VIEWS = [
  {
    id: "workshop",
    label: "Workshop Management",
    route: "app.0machine.com/dashboard",
    caption:
      "Connected Workshop OS: manage active jobs, sheet inventory alerts, machine presets, SVG/DXF cut-time analysis, and client quotes in one workspace.",
  },
  {
    id: "ai-studio",
    label: "AI Design Studio",
    route: "app.0machine.com/laser-ai",
    caption:
      "AI Laser Studio: turn text descriptions into closed-contour Cut, Score, Stencil, and Multi-Layer SVG/DXF vectors.",
  },
  {
    id: "parametric-cad",
    label: "Parametric 3D CAD",
    route: "0machine.com/tools/birdhouse-generator",
    href: "/tools/birdhouse-generator",
    caption:
      "Parametric 3D CAD: drag live 3D dimension handles, apply sheet thickness and kerf offset, and export 1:1 press-fit SVG & DXF plans.",
  },
  {
    id: "smart-nesting",
    label: "Smart Nesting",
    route: "app.0machine.com/nesting",
    caption:
      "Smart Nesting: pack parts across sheet dimensions with kerf spacing and 90-degree rotation to calculate sheet count and unit material cost.",
  },
  {
    id: "design-library",
    label: "Commercial Design Library",
    route: "app.0machine.com/library",
    caption:
      "Commercial Design Library: select categorized ready-to-cut laser packs and move directly into sheet planning and job quoting.",
  },
];

export default function Hero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const currentView = CAPABILITY_VIEWS[activeIndex];

  const handleCapabilitySelect = (idx, id) => {
    setActiveIndex(idx);
    if (id === "ai-studio") {
      trackEvent("ai_studio_click", { source: "hero_capability_tab" });
    } else if (id === "parametric-cad") {
      trackEvent("cad_generator_click", { source: "hero_capability_tab" });
    } else if (id === "design-library") {
      trackEvent("design_vault_click", { source: "hero_capability_tab" });
    }
  };

  return (
    <section
      id="hero"
      className="relative pt-24 sm:pt-32 pb-16 sm:pb-24 bg-[#0E100F] border-b border-[#232520] overflow-hidden"
    >
      <div className="absolute inset-0 grid-pattern opacity-20 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#2E302A] bg-[#141513] mb-5 sm:mb-6">
            <span className="w-2 h-2 rounded-full bg-[#B1FA63]" aria-hidden="true" />
            <span className="text-[11px] sm:text-xs font-mono font-semibold tracking-[0.14em] uppercase text-[#FFFCE1]">
              THE ALL-IN-ONE LASER WORKSHOP OS
            </span>
          </div>

          {/* Single H1 */}
          <h1 className="text-[32px] sm:text-5xl lg:text-[64px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.08] tracking-[-0.03em] mb-5">
            Your Entire Laser Workshop.{" "}
            <span className="text-[#FE7733]">One Operating System.</span>
          </h1>

          {/* Description */}
          <p className="text-base sm:text-xl text-[#94A0B2] max-w-2xl mx-auto leading-relaxed mb-8">
            Design, generate, nest, produce, and manage your laser business — all in one connected workspace.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 max-w-md sm:max-w-none mx-auto mb-8">
            <AppLink
              eventName="hero_primary_cta_click"
              eventMeta={{ destination: "app.0machine.com", position: "hero" }}
              trackSignupStart
              signupSource="hero_primary_cta"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 min-h-[48px] rounded-xl bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-bold text-sm sm:text-base font-[Outfit] transition-colors"
            >
              <span>Start Free — No Credit Card Required</span>
              <ArrowRight size={17} aria-hidden="true" />
            </AppLink>

            <a
              href="#create-generate"
              onClick={() =>
                trackEvent("hero_secondary_cta_click", {
                  destination: "#create-generate",
                  position: "hero",
                })
              }
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#141513] hover:bg-[#1B1D1A] border border-[#2E302A] hover:border-[#B1FA63]/60 text-[#FFFCE1] font-semibold text-sm sm:text-base font-[Outfit] transition-colors"
            >
              <span>Explore 3D CAD &amp; AI Tools</span>
            </a>
          </div>

          {/* 5 Supporting Capability Labels */}
          <div
            role="tablist"
            aria-label="0Machine Ecosystem Capabilities"
            className="flex flex-wrap items-center justify-center gap-2 mb-8 sm:mb-10"
          >
            {CAPABILITY_VIEWS.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleCapabilitySelect(idx, item.id)}
                  className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#191C17] border-[#B1FA63]/70 text-[#B1FA63]"
                      : "bg-[#141513] border-[#262823] text-[#94A0B2] hover:text-[#FFFCE1] hover:border-[#3A3D35]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Graphic Visual Stage */}
        <HeroVisualStage currentView={currentView} />
      </div>
    </section>
  );
}
