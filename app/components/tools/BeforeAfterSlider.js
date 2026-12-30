"use client";

import { useState } from "react";
import { MoveHorizontal } from "lucide-react";

export default function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = "Before",
  afterLabel = "After",
  alt = "Before and after laser comparison",
  aspectClass = "aspect-[4/3]",
  compact = false,
  defaultPct = 50,
}) {
  const [sliderPct, setSliderPct] = useState(defaultPct);

  return (
    <div
      className="relative rounded-xl overflow-hidden border border-[#EDEDED]/[0.08] bg-[#0F0F10] select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <div className={`relative ${aspectClass} w-full overflow-hidden bg-[#0F0F10]`}>
        {/* Right side: After */}
        <img
          src={afterSrc}
          alt={`${alt} — ${afterLabel}`}
          width={800}
          height={600}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* Left clipped side: Before */}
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

        {/* Vertical divider */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#FE7733]/90"
          style={{ left: `${sliderPct}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#19191B] border border-[#FE7733] flex items-center justify-center">
            <MoveHorizontal size={16} strokeWidth={1.5} className="text-[#EDEDED]" />
          </div>
        </div>

        {/* Corner labels */}
        <span className="pointer-events-none absolute top-3 left-3 px-2 py-1 rounded-md bg-[#0F0F10]/85 border border-[#EDEDED]/[0.12] font-mono text-xs text-[#EDEDED]">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute top-3 right-3 px-2 py-1 rounded-md bg-[#0F0F10]/85 border border-[#EDEDED]/[0.12] font-mono text-xs text-[#EDEDED]">
          {afterLabel}
        </span>

        {/* Accessible range input */}
        <input
          type="range"
          min={5}
          max={95}
          autoComplete="off"
          value={sliderPct}
          onChange={(e) => setSliderPct(Number(e.target.value))}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Before and after comparison slider: ${beforeLabel} vs ${afterLabel}`}
          className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDEDED]/[0.08] bg-[#141415] px-4 py-2 text-xs">
          <span className="text-[#A1A1A6]">Drag slider to compare input and laser output</span>
          <span className="font-mono tabular-nums text-[#EDEDED]">
            {sliderPct}% {beforeLabel} / {100 - sliderPct}% {afterLabel}
          </span>
        </div>
      )}
    </div>
  );
}
