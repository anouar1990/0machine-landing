"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AppLink from "./AppLink";
import { trackEvent } from "../lib/analytics";

export default function FinalCTA() {
  return (
    <section id="get-started" className="relative py-16 sm:py-24 bg-[#090B0A] scroll-mt-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#121513] p-8 sm:p-14 text-center shadow-2xl">
          {/* Subtle Nano Banana Laser Craft Backdrop */}
          <img
            src="/assets/nanobanana/hero-laser-os-sm.webp"
            alt=""
            aria-hidden="true"
            width={768}
            height={432}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-screen pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0D100F] via-[#0D100F]/85 to-[#0D100F]/75 pointer-events-none"
          />

          <div className="relative z-10 max-w-2xl mx-auto space-y-5">
            <h2 className="text-3xl sm:text-5xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.03em] leading-[1.06]">
              Ready to Cut Smarter?
            </h2>

            <p className="text-sm sm:text-lg text-[#AAB4C4]">
              Start free in seconds — AI vectors, 3D press-fit CAD, sheet nesting, and workshop quotes in one place.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 pt-2">
              <AppLink
                queryParams={{ mode: "signup" }}
                trackSignupStart
                signupSource="final_cta_primary"
                className="inline-flex items-center justify-center gap-2.5 px-8 py-4 min-h-[50px] rounded-full bg-[#FE7733] hover:bg-[#FF8B4D] text-[#0E100F] font-extrabold text-sm sm:text-base font-[Outfit] shadow-[0_0_32px_rgba(254,119,51,0.4)] transition-all"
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
                className="inline-flex items-center justify-center gap-2 px-6 py-4 min-h-[50px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[#FFFCE1] font-bold text-sm sm:text-base font-[Outfit] transition-colors"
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
