"use client";
import React from "react";
import Link from "next/link";
import { Home, Box, Layers, Grid, ArrowRight, Wrench } from "lucide-react";

const CAD_TOOLS = [
  {
    title: "3D Birdhouse Studio",
    badge: "NEW · LIVE 3D",
    badgeColor: "bg-[#B1FA63] text-[#0E100F]",
    caption: "9-part ornament · 36 styles · 6 interactive 3D handles",
    href: "/tools/birdhouse-generator",
    svgPreview: "birdhouse",
    icon: Home,
  },
  {
    title: "3D Finger-Joint Box",
    badge: "LIVE 3D FOLD",
    badgeColor: "bg-[#FE7733] text-white",
    caption: "Kerf-compensated press-fit boxes with 3D fold preview",
    href: "/tools/box-generator",
    svgPreview: "box",
    icon: Box,
  },
  {
    title: "Living Hinge Maker",
    badge: "BENDABLE WOOD",
    badgeColor: "bg-[#141513]/90 backdrop-blur-md text-[#FFFCE1] border border-white/15",
    caption: "Parametric lattice cuts to bend rigid plywood cleanly",
    href: "/tools/living-hinge",
    svgPreview: "hinge",
    icon: Layers,
  },
  {
    title: "Speed × Power Matrix",
    badge: "CALIBRATION",
    badgeColor: "bg-[#141513]/90 backdrop-blur-md text-[#FFFCE1] border border-white/15",
    caption: "Calibration burn grid + kerf feeler gauge in 1 click",
    href: "/tools/test-matrix",
    svgPreview: "matrix",
    icon: Grid,
  },
];

function VectorMiniPreview({ kind }) {
  if (kind === "birdhouse") {
    return (
      <svg viewBox="0 0 240 150" className="w-full h-full bg-[#0C0F14]" aria-hidden="true">
        <polygon points="84,82 128,56 172,82 172,130 128,142 84,130" fill="#2A190C" stroke="#180D05" strokeWidth="1.2" />
        <polygon points="128,56 172,82 168,128 128,140" fill="#D5D0C6" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="84,82 128,56 128,140 88,128" fill="#BDB7AC" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="74,86 128,48 132,53 80,92" fill="#E5E0D6" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="128,48 182,86 176,92 124,53" fill="#C9C3B8" stroke="#2B1708" strokeWidth="1.6" />
        <path d="M122,49 L122,34 A6,6 0 0 1 134,34 L134,49 Z" fill="#D5D0C6" stroke="#2B1708" strokeWidth="1.5" />
        <circle cx="148" cy="100" r="13" fill="#E5E0D6" stroke="#2B1708" strokeWidth="1.5" />
        <circle cx="148" cy="100" r="8" fill="#1C1008" />
        {[
          { x: 103, y: 66 },
          { x: 128, y: 46 },
          { x: 148, y: 100 },
          { x: 168, y: 84 },
          { x: 128, y: 124 },
        ].map((g, idx) => (
          <g key={idx}>
            <circle cx={g.x} cy={g.y} r="6.8" fill="none" stroke="#B1FA63" strokeWidth="0.9" strokeDasharray="2 1.5" opacity="0.8" />
            <circle cx={g.x} cy={g.y} r="4.2" fill="#B1FA63" stroke="#FFFFFF" strokeWidth="1.1" />
          </g>
        ))}
      </svg>
    );
  }
  if (kind === "box") {
    return (
      <svg viewBox="0 0 240 150" className="w-full h-full bg-[#0C0F14]" aria-hidden="true">
        <polygon points="64,68 120,38 176,68 120,98" fill="#E4DFD5" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="64,68 120,98 120,136 64,106" fill="#BDB7AC" stroke="#2B1708" strokeWidth="1.6" />
        <polygon points="176,68 120,98 120,136 176,106" fill="#D5D0C6" stroke="#2B1708" strokeWidth="1.6" />
        <line x1="64" y1="115" x2="120" y2="144" stroke="#FE7733" strokeWidth="1.4" strokeDasharray="3 2.5" />
        <line x1="120" y1="144" x2="176" y2="115" stroke="#B1FA63" strokeWidth="1.4" strokeDasharray="3 2.5" />
      </svg>
    );
  }
  if (kind === "hinge") {
    return (
      <svg viewBox="0 0 240 150" className="w-full h-full bg-[#0C0F14]" aria-hidden="true">
        <rect x="28" y="38" width="184" height="94" rx="6" fill="none" stroke="#FE7733" strokeWidth="1.6" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((col) => {
          const x = 48 + col * 14.4;
          const even = col % 2 === 0;
          return even ? (
            <g key={col} stroke="#B1FA63" strokeWidth="1.3" strokeLinecap="round">
              <line x1={x} y1="45" x2={x} y2="79" />
              <line x1={x} y1="91" x2={x} y2="125" />
            </g>
          ) : (
            <g key={col} stroke="#B1FA63" strokeWidth="1.3" strokeLinecap="round">
              <line x1={x} y1="38" x2={x} y2="60" />
              <line x1={x} y1="70" x2={x} y2="100" />
              <line x1={x} y1="110" x2={x} y2="132" />
            </g>
          );
        })}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 150" className="w-full h-full bg-[#0C0F14]" aria-hidden="true">
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3, 4].map((c) => {
          const alpha = 0.2 + ((r + c) / 8) * 0.75;
          return (
            <rect
              key={`${r}-${c}`}
              x={38 + c * 34}
              y={38 + r * 24}
              width="24"
              height="18"
              rx="3"
              fill={`rgba(254, 119, 51, ${alpha.toFixed(2)})`}
              stroke="#FE7733"
              strokeWidth="1"
            />
          );
        })
      )}
    </svg>
  );
}

export default function CadGeneratorsShowcase() {
  return (
    <section
      id="cad-tools"
      className="relative py-20 sm:py-24 bg-[#0B0D0C] border-t border-[#2A2C27] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#141513] border border-[#383A33] text-[#FFA266] text-[11px] font-mono font-bold uppercase tracking-widest mb-3">
              <Wrench size={12} className="text-[#FE7733]" />
              <span>Instant Browser CAD</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.03em]">
              3D &amp; Parametric{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#B1FA63] to-[#FE7733]">
                Cut-File Generators.
              </span>
            </h2>
          </div>

          <Link
            href="/tools"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#141513] hover:bg-[#1C1E1A] border border-[#383A33] hover:border-[#FE7733] text-xs font-bold text-[#FFFCE1] transition-all self-start sm:self-auto"
          >
            <span>View All 7 CAD Tools</span>
            <ArrowRight size={14} className="text-[#FE7733]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {CAD_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.title}
                href={tool.href}
                className="group rounded-3xl bg-[#131513] border border-[#2E3029] hover:border-[#B1FA63]/60 overflow-hidden flex flex-col justify-between transition-all hover:-translate-y-1 hover:shadow-2xl"
              >
                <div>
                  <div className="relative aspect-[16/10] bg-[#0B0D10] overflow-hidden border-b border-[#242620]">
                    <VectorMiniPreview kind={tool.svgPreview} />
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold uppercase tracking-wider shadow ${tool.badgeColor}`}
                    >
                      {tool.badge}
                    </span>
                  </div>

                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h3 className="text-base font-bold font-[Outfit] text-[#FFFCE1] group-hover:text-[#B1FA63] transition-colors">
                        {tool.title}
                      </h3>
                      <Icon size={15} className="text-[#8B95A8] group-hover:text-[#FE7733] shrink-0" />
                    </div>
                    <p className="text-xs text-[#8B95A8] leading-relaxed">
                      {tool.caption}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-4 flex items-center justify-between text-xs font-bold text-[#FE7733]">
                  <span>Launch Generator</span>
                  <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
