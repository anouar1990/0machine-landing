"use client";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Check } from "lucide-react";
import AppLink from "./AppLink";
import { trackEvent } from "../lib/analytics";

export default function Hero() {
  return (
    <section
      id="hero"
      className="relative pt-24 sm:pt-32 pb-16 sm:pb-24 bg-[#090B0A] overflow-hidden border-b border-white/[0.08]"
    >
      {/* Living Ambient Warm Laser & Lime Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 w-[560px] h-[480px] rounded-full bg-[#FE7733]/18 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 -left-24 w-[460px] h-[380px] rounded-full bg-[#B1FA63]/10 blur-[130px]"
      />
      <div className="absolute inset-0 grid-pattern opacity-20 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Crisp, Zero-Blabla Conversion Hook */}
          <div className="lg:col-span-6 text-left space-y-6">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.04] backdrop-blur-sm">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B1FA63] opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#B1FA63]" />
              </span>
              <span className="text-[11px] sm:text-xs font-mono font-semibold tracking-wider uppercase text-[#FFFCE1]">
                Laser Workshop OS · AI + 3D CAD
              </span>
            </div>

            <h1 className="text-[36px] sm:text-5xl xl:text-[62px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.04] tracking-[-0.03em]">
              Design, Nest &amp; Run{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FE7733] via-[#FFA057] to-[#B1FA63]">
                Your Laser Shop.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#AAB4C4] max-w-xl leading-relaxed">
              Generate cut-ready vectors, customize 3D press-fit CAD, pack every plywood sheet tightly, and send instant client quotes from one workspace.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
              <AppLink
                queryParams={{ mode: "signup" }}
                eventName="hero_primary_cta_click"
                eventMeta={{ destination: "app.0machine.com", position: "hero" }}
                trackSignupStart
                signupSource="hero_primary_cta"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[52px] rounded-full bg-[#FE7733] hover:bg-[#FF8B4D] text-[#0E100F] font-extrabold text-sm sm:text-base font-[Outfit] shadow-[0_0_36px_rgba(254,119,51,0.42)] hover:shadow-[0_0_48px_rgba(254,119,51,0.6)] transition-all active:scale-[0.98]"
              >
                <span>Start Free — No Credit Card</span>
                <ArrowRight size={18} aria-hidden="true" />
              </AppLink>

              <a
                href="#laser-ai"
                onClick={() =>
                  trackEvent("hero_secondary_cta_click", {
                    destination: "#laser-ai",
                    position: "hero",
                  })
                }
                className="inline-flex items-center justify-center gap-2 px-6 py-4 min-h-[52px] rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 hover:border-[#B1FA63]/60 text-[#FFFCE1] font-bold text-sm sm:text-base font-[Outfit] transition-all"
              >
                <Sparkles size={16} className="text-[#B1FA63]" aria-hidden="true" />
                <span>Try Live AI Generator</span>
              </a>
            </div>

            {/* Minimal Proof Bullets */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs sm:text-sm text-[#AAB4C4]">
              {[
                "LightBurn, xTool & Ruida ready",
                "SVG & AutoCAD R12 DXF",
                "Free Forever plan",
              ].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check size={14} className="text-[#B1FA63] flex-shrink-0" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Right: Alive Nano Banana Studio Laser Centerpiece */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative"
          >
            {/* Outer warm glow halo */}
            <div
              aria-hidden="true"
              className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-[#FE7733]/25 via-transparent to-[#B1FA63]/20 blur-2xl -z-10"
            />

            <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#121513] shadow-[0_28px_80px_rgba(0,0,0,0.85)] group">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0F0E]">
                <picture>
                  <source
                    media="(max-width: 640px)"
                    srcSet="/assets/nanobanana/hero-laser-os-sm.webp"
                    type="image/webp"
                  />
                  <img
                    src="/assets/nanobanana/hero-laser-os.webp"
                    alt="Precision laser cutter carving a multi-layered Baltic birch wooden mandala with glowing CAD vector guides and orange sparks"
                    width={1440}
                    height={810}
                    fetchPriority="high"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
                  />
                </picture>

                {/* Subtle bottom gradient for badge contrast */}
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute inset-0 bg-gradient-to-t from-[#090B0A]/85 via-transparent to-black/20 pointer-events-none"
                />

                {/* Top-left Live Laser Telemetry Pill */}
                <div className="absolute top-3 left-3 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-[#0B0D0C]/85 backdrop-blur-md border border-white/15 flex items-center gap-2 text-[10px] sm:text-[11px] font-mono text-[#FFFCE1]">
                  <span className="w-2 h-2 rounded-full bg-[#FE7733] animate-pulse" />
                  <span>Cut · Score · Kerf 0.15 mm</span>
                </div>

                {/* Desktop Floating Ecosystem Strip */}
                <div className="hidden sm:flex absolute bottom-3.5 left-3.5 right-3.5 flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#0D100F]/88 backdrop-blur-md border border-white/12">
                  <div className="text-xs sm:text-sm font-bold text-[#FFFCE1] font-[Outfit]">
                    Idea → 3D CAD → Sheet Nesting → Client Quote
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-[#B1FA63]">
                    All in 0Machine
                  </span>
                </div>
              </div>

              {/* Mobile Unobstructed Caption Bar */}
              <div className="flex sm:hidden items-center justify-between gap-2 px-3.5 py-2.5 bg-[#101311] border-t border-white/10">
                <span className="text-[11px] font-bold text-[#FFFCE1] font-[Outfit] truncate">
                  Idea → 3D CAD → Nesting → Quote
                </span>
                <span className="text-[10px] font-mono font-semibold text-[#B1FA63] flex-shrink-0">
                  All in 0Machine
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
