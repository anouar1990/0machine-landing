"use client";
import dynamic from "next/dynamic";
import { Sparkles } from "lucide-react";
import VectorMarqueeGalleryV2 from "./v2/VectorMarqueeGalleryV2";

const LaserAiSection = dynamic(() => import("./LaserAiSection"), {
  ssr: false,
  loading: () => (
    <div className="rounded-2xl border border-white/10 bg-[#141513] p-8 min-h-[260px] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[#FE7733] border-t-transparent animate-spin" />
    </div>
  ),
});

export default function LiveAiShowcase({ heroPromptRequest = null, onSelectSample = null }) {
  return (
    <section
      id="laser-ai"
      className="relative py-16 sm:py-24 bg-[#09090B] border-b border-white/[0.08] overflow-hidden scroll-mt-20"
    >
      {/* Backward-compatible anchor alias for legacy #create-generate links */}
      <span id="create-generate" aria-hidden="true" className="sr-only scroll-mt-20" />

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[#FE7733] mb-3">
            <Sparkles size={13} aria-hidden="true" />
            <span>Interactive Live Demo</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FAFAFA] tracking-[-0.025em]">
            Type an Idea.{" "}
            <span className="text-[#FE7733]">Get Cut-Ready Vectors.</span>
          </h2>
          <p className="text-sm text-[#A1A1AA] mt-2">
            Pick a prompt or write your own to generate closed SVG contours live.
          </p>
        </div>

        <LaserAiSection embedded heroPromptRequest={heroPromptRequest} />
      </div>

      <div className="relative z-10">
        <VectorMarqueeGalleryV2 onSelectSample={onSelectSample} />
      </div>
    </section>
  );
}
