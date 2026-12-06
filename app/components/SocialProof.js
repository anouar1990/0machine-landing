"use client";
import React from "react";
import { Star } from "lucide-react";

const METRICS = [
  { value: "10,000+", label: "Active Makers & Shops" },
  { value: "300K+", label: "Commercial Cut Files" },
  { value: "-35%", label: "Average Sheet Scrap" },
  { value: "4.9/5", label: "Workshop Rating" },
];

const REVIEWS = [
  {
    quote:
      "True-shape nesting paid for our Pro plan in one afternoon of 3mm birch cuts.",
    name: "Julian R.",
    role: "CO2 Workshop Owner · Lyon",
    avatar: "JR",
  },
  {
    quote:
      "I generate custom SVG ornaments in LaserAI and send WhatsApp quotes right from my phone.",
    name: "Maya C.",
    role: "Etsy Laser Seller · Austin",
    avatar: "MC",
  },
  {
    quote:
      "Having presets, sheet stock, 3D box/birdhouse CAD, and job costing in one place is unmatched.",
    name: "Tariq P.",
    role: "CNC & Fiber Studio · Casablanca",
    avatar: "TP",
  },
];

export default function SocialProof() {
  return (
    <section className="relative py-20 sm:py-24 bg-[#0B0D0C] border-t border-[#2A2C27] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Compact 4-Metric Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-10">
          {METRICS.map((m) => (
            <div
              key={m.label}
              className="rounded-2xl bg-[#131513] border border-[#2C2E28] px-5 py-5 text-center"
            >
              <div className="text-3xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] tracking-tight">
                {m.value}
              </div>
              <div className="text-xs font-mono text-[#8B95A8] mt-1">
                {m.label}
              </div>
            </div>
          ))}
        </div>

        {/* 3 Crisp 1-Sentence Maker Reviews */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {REVIEWS.map((r) => (
            <div
              key={r.name}
              className="rounded-3xl bg-[#131513] border border-[#2C2E28] p-6 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-center gap-1 text-[#FE7733] mb-3">
                  {[0, 1, 2, 3, 4].map((k) => (
                    <Star key={k} size={13} fill="#FE7733" />
                  ))}
                </div>
                <p className="text-sm text-[#FFFCE1]/90 leading-relaxed">
                  &ldquo;{r.quote}&rdquo;
                </p>
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-white/5">
                <div className="w-9 h-9 rounded-full bg-[#FE7733]/15 border border-[#FE7733]/30 flex items-center justify-center text-xs font-bold text-[#FE7733]">
                  {r.avatar}
                </div>
                <div>
                  <div className="text-xs font-bold text-white">{r.name}</div>
                  <div className="text-[11px] text-[#8B95A8]">{r.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
