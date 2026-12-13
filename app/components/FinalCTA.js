"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AppLink from "./AppLink";
import { trackEvent } from "../lib/analytics";

export default function FinalCTA() {
  return (
    <section id="get-started" className="relative py-16 sm:py-24 bg-[#0E0E11] scroll-mt-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="relative rounded-2xl overflow-hidden border border-white/[0.1] bg-[#131316] p-8 sm:p-14 text-center">
          <div className="relative z-10 max-w-2xl mx-auto space-y-5">
            <h2 className="text-3xl sm:text-5xl font-black font-[Outfit] text-[#FAFAFA] tracking-[-0.03em] leading-[1.06]">
              Ready to Cut Smarter?
            </h2>

            <p className="text-sm sm:text-lg text-[#A1A1AA]">
              Start free in seconds — AI vectors, 3D press-fit CAD, sheet nesting, and workshop quotes in one place.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 pt-2">
              <AppLink
                queryParams={{ mode: "signup" }}
                trackSignupStart
                signupSource="final_cta_primary"
                className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 min-h-[50px] rounded-xl bg-[#FE7733] hover:bg-[#E56625] text-[#09090B] font-extrabold text-sm sm:text-base font-[Outfit] transition-colors"
              >
                <span>Start Free — No Credit Card</span>
                <ArrowRight size={17} aria-hidden="true" />
              </AppLink>

              <Link
                href="/tools"
                onClick={() =>
                  trackEvent("cad_generator_click", {
                    source: "final_cta_tools",
                    destination: "/tools",
                  })
                }
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[50px] rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.12] text-[#FAFAFA] font-bold text-sm sm:text-base font-[Outfit] transition-colors"
              >
                <span>Explore Free 3D CAD Tools</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
