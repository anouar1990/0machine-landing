"use client";

import { useState } from "react";
import { MoveHorizontal } from "lucide-react";

export default function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = "BEFORE",
  afterLabel = "AFTER",
  alt = "Black and white before and after comparison",
  aspectClass = "aspect-[4/3]",
  compact = false,
  defaultPct = 50,
}) {
  const [sliderPct, setSliderPct] = useState(defaultPct);

  return (
    <div
      className="relative rounded-xl overflow-hidden border border-white/[0.1] bg-[#09090B] select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <div className={`relative ${aspectClass} w-full overflow-hidden bg-[#09090B]`}>
        {/* Right side: AFTER */}
        <img
          src={afterSrc}
          alt={`${alt} — ${afterLabel}`}
          width={800}
          height={600}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* Left clipped side: BEFORE */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
        >
          <img
            src={beforeSrc}
            alt={`${alt} — ${beforeLabel}`}
            width={800}
            height={600}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>

        {/* Vertical Orange Divider */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#FE7733]"
          style={{ left: `${sliderPct}%` }}
        >
          <div
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-[#09090B] border-2 border-[#FE7733] flex items-center justify-center shadow-lg ${
              compact ? "w-7 h-7" : "w-9 h-9"
            }`}
          >
            <MoveHorizontal size={compact ? 12 : 15} className="text-[#FAFAFA]" />
          </div>
        </div>

        {/* Corner Labels */}
        <span
          className={`pointer-events-none absolute rounded bg-[#09090B]/90 border border-white/15 font-mono font-bold uppercase tracking-wider text-zinc-100 ${
            compact ? "top-2 left-2 px-1.5 py-0.5 text-[9px]" : "top-3 left-3 px-2.5 py-1 text-[10px]"
          }`}
        >
          {beforeLabel}
        </span>
        <span
          className={`pointer-events-none absolute rounded bg-[#09090B]/90 border border-white/15 font-mono font-bold uppercase tracking-wider text-[#FE7733] ${
            compact ? "top-2 right-2 px-1.5 py-0.5 text-[9px]" : "top-3 right-3 px-2.5 py-1 text-[10px]"
          }`}
        >
          {afterLabel}
        </span>

        {/* Accessible Full-Area Range Control */}
        <input
          type="range"
          min={5}
          max={95}
          value={sliderPct}
          onChange={(e) => setSliderPct(Number(e.target.value))}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Before and after comparison slider: ${beforeLabel} vs ${afterLabel}`}
          className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0E0E12] px-4 py-2.5 text-xs">
          <span className="text-zinc-400">Drag slider to compare black &amp; white input vs. laser output</span>
          <span className="font-mono font-semibold text-zinc-200">
            {sliderPct}% {beforeLabel} / {100 - sliderPct}% {afterLabel}
          </span>
        </div>
      )}
    </div>
  );
}
