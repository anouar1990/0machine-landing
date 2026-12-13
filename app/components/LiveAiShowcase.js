"use client";
import dynamic from "next/dynamic";
import { Sparkles } from "lucide-react";

const LaserAiSection = dynamic(() => import("./LaserAiSection"), {
  ssr: false,
  loading: () => (
    <div className="rounded-2xl border border-white/10 bg-[#141513] p-8 min-h-[260px] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[#FE7733] border-t-transparent animate-spin" />
    </div>
  ),
});

export default function LiveAiShowcase({ heroPromptRequest = null }) {
  return (
    <section
      id="laser-ai"
      className="relative py-16 sm:py-24 bg-[#090B0A] border-b border-white/[0.08] overflow-hidden scroll-mt-20"
    >
      {/* Backward-compatible anchor alias for legacy #create-generate links */}
      <span id="create-generate" aria-hidden="true" className="sr-only scroll-mt-20" />
      {/* Warm ambient glow behind interactive AI studio */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[640px] h-[340px] rounded-full bg-[#FE7733]/12 blur-[130px]"
      />

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#B1FA63]/10 border border-[#B1FA63]/30 text-[#B1FA63] text-[11px] font-mono font-bold uppercase tracking-widest mb-3">
            <Sparkles size={13} aria-hidden="true" />
            <span>Interactive Live Demo</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.025em]">
            Type an Idea.{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FE7733] to-[#B1FA63]">
              Get Cut-Ready Vectors.
            </span>
          </h2>
          <p className="text-sm text-[#9AA5B6] mt-2">
            Pick a prompt or write your own to generate closed SVG contours live.
          </p>
        </div>

        <LaserAiSection embedded heroPromptRequest={heroPromptRequest} />
      </div>
    </section>
  );
}
