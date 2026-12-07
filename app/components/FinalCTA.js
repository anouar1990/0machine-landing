"use client";
import { ArrowRight } from "lucide-react";
import AppLink from "./AppLink";
import { trackEvent } from "../lib/analytics";

export default function FinalCTA() {
  return (
    <section
      id="get-started"
      className="relative py-16 sm:py-24 bg-[#0B0C0B]"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl border border-[#2C2E28] bg-[#131513] p-8 sm:p-12 lg:p-14 text-center">
          <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.025em] leading-[1.1] mb-4">
            Ready to Run Your Workshop Smarter?
          </h2>

          <p className="text-sm sm:text-lg text-[#94A0B2] max-w-2xl mx-auto leading-relaxed mb-8">
            Start with the tools you need today. Grow into a complete workshop operating system with 0Machine.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 max-w-md sm:max-w-none mx-auto">
            <AppLink
              trackSignupStart
              signupSource="final_cta_primary"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 min-h-[48px] rounded-xl bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-bold text-sm sm:text-base font-[Outfit] transition-colors"
            >
              <span>Start Free — No Credit Card Required</span>
              <ArrowRight size={17} aria-hidden="true" />
            </AppLink>

            <a
              href="#create-generate"
              onClick={() =>
                trackEvent("cad_generator_click", {
                  source: "final_cta_secondary",
                  destination: "#create-generate",
                })
              }
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#181A17] hover:bg-[#20231F] border border-[#2E302A] hover:border-[#B1FA63]/60 text-[#FFFCE1] font-semibold text-sm sm:text-base font-[Outfit] transition-colors"
            >
              <span>Explore 3D CAD &amp; AI Tools</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
