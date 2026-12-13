"use client";

const COMPAT_ECOSYSTEM = [
  { name: "LightBurn", detail: "Hairline SVG & DXF" },
  { name: "xTool Creative Space", detail: "D1 / P2 / S1 Ready" },
  { name: "Ruida Controllers", detail: "CO2 Cut / Score Layers" },
  { name: "Glowforge", detail: "Color-Mapped SVG" },
  { name: "RDWorks", detail: "AutoCAD R12 DXF" },
  { name: "Adobe Illustrator", detail: "Closed Paths" },
  { name: "Inkscape", detail: "Millimeter Scaled" },
  { name: "CorelDRAW", detail: "Zero Self-Intersections" },
];

export default function CompatibilityStripV2() {
  return (
    <section
      aria-label="Laser software and controller compatibility"
      className="py-12 sm:py-16 bg-[#09090B] border-b border-white/[0.08]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <p className="text-xs font-mono font-medium uppercase tracking-widest text-[#71717A]">
            Works With The Laser Controllers &amp; Software You Already Run
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {COMPAT_ECOSYSTEM.map((item) => (
            <div
              key={item.name}
              className="rounded-xl border border-white/[0.08] bg-[#131316] px-4 py-3.5 flex flex-col items-center text-center hover:border-white/[0.18] transition-colors"
            >
              <span className="text-sm sm:text-base font-extrabold font-[Outfit] text-[#FAFAFA]">
                {item.name}
              </span>
              <span className="text-[11px] font-mono text-[#71717A] mt-0.5">
                {item.detail}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
