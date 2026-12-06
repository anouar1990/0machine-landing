"use client";
import React from "react";
import Link from "next/link";
import { trackEvent } from "../lib/analytics";

export default function FinalCTA() {
  return (
    <section className="relative py-20 sm:py-24 overflow-hidden bg-[#0B0D0C] border-t border-[#2A2C27]">
      <div className="absolute inset-0 grid-pattern opacity-15 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[260px] bg-[#FE7733]/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center">
        <div className="rounded-3xl bg-[#131513] border border-[#2E3029] p-8 sm:p-14 shadow-2xl">
          <h2 className="text-3xl sm:text-5xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.03em] leading-[1.04] mb-4">
            Ready to Cut Smarter?{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FE7733] to-[#B1FA63]">
              Start Free Today.
            </span>
          </h2>

          <p className="text-sm sm:text-base text-[#8B95A8] max-w-lg mx-auto mb-8">
            No credit card required. Instant access to LaserAI, 3D CAD generators &amp; your Workshop OS.
          </p>

          <div className="flex flex-col sm:flex-row gap-3.5 justify-center items-center">
            <a
              href="https://app.0machine.com"
              onClick={() => trackEvent("cta_click", { button: "final_cta_trial" })}
              className="inline-flex items-center justify-center gap-2 px-9 py-4 rounded-full bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-black text-sm sm:text-base tracking-tight transition-all font-[Outfit] shadow-xl shadow-[#FE7733]/30 w-full sm:w-auto"
            >
              <span>Launch App Free →</span>
            </a>
            <Link
              href="/tools/birdhouse-generator"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-[#191B18] hover:bg-[#222520] border border-[#383A33] hover:border-[#B1FA63] text-[#FFFCE1] font-bold text-sm sm:text-base tracking-tight transition-all font-[Outfit] w-full sm:w-auto"
            >
              <span>Open 3D Birdhouse Studio</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
