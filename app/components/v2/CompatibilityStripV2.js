"use client";

const COMPAT_ECOSYSTEM = [
  {
    name: "LightBurn",
    detail: "Hairline SVG & DXF",
    logo: "/assets/brands/lightburn.svg",
    isWordmark: false,
  },
  {
    name: "xTool Creative Space",
    detail: "D1 / P2 / S1 Ready",
    logo: "/assets/brands/xtool.png",
    isWordmark: true,
  },
  {
    name: "Ruida Controllers",
    detail: "CO2 Cut / Score Layers",
    logo: "/assets/brands/ruida.png",
    isWordmark: true,
  },
  {
    name: "Glowforge",
    detail: "Color-Mapped SVG",
    logo: "/assets/brands/glowforge.svg",
    isWordmark: true,
  },
  {
    name: "RDWorks",
    detail: "AutoCAD R12 DXF",
    logo: "/assets/brands/rdworks.png",
    isWordmark: false,
  },
  {
    name: "Adobe Illustrator",
    detail: "Closed Paths",
    logo: "/assets/brands/illustrator.svg",
    isWordmark: false,
  },
  {
    name: "Inkscape",
    detail: "Millimeter Scaled",
    logo: "/assets/brands/inkscape.svg",
    isWordmark: false,
  },
  {
    name: "CorelDRAW",
    detail: "Zero Self-Intersections",
    logo: "/assets/brands/coreldraw.svg",
    isWordmark: false,
  },
];

function BrandCard({ item }) {
  return (
    <div className="shrink-0 w-56 sm:w-64 rounded-xl border border-white/[0.08] bg-[#131316] px-5 py-4 hover:border-[#FE7733]/40 transition-colors flex flex-col items-center justify-center text-center min-h-[96px]">
      {item.isWordmark ? (
        <div className="h-8 flex items-center justify-center mb-1.5">
          <img
            src={item.logo}
            alt={item.name}
            height={28}
            loading="lazy"
            decoding="async"
            className="h-6 sm:h-7 w-auto max-w-[168px] object-contain opacity-95"
          />
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2.5 h-8 mb-1.5">
          <img
            src={item.logo}
            alt={`${item.name} logo`}
            width={24}
            height={24}
            loading="lazy"
            decoding="async"
            className="w-6 h-6 object-contain shrink-0 opacity-95"
          />
          <span className="text-sm sm:text-base font-extrabold font-[Outfit] text-[#FAFAFA] whitespace-nowrap">
            {item.name}
          </span>
        </div>
      )}
      <span className="text-[11px] font-mono text-[#71717A] tracking-wide">
        {item.detail}
      </span>
    </div>
  );
}

export default function CompatibilityStripV2() {
  return (
    <section
      aria-label="Laser software and controller compatibility"
      className="py-12 sm:py-16 bg-[#09090B] border-b border-white/[0.08] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-8 text-center">
        <p className="text-xs font-mono font-medium uppercase tracking-widest text-[#71717A]">
          Works With The Laser Controllers &amp; Software You Already Run
        </p>
      </div>

      {/* Infinite Left-to-Right Brand Marquee */}
      <div className="marquee-track relative w-full overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 sm:w-28 bg-gradient-to-r from-[#09090B] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 sm:w-28 bg-gradient-to-l from-[#09090B] to-transparent"
        />
        <div className="animate-brand-marquee-ltr">
          <div className="flex shrink-0 items-stretch gap-4 pr-4">
            {COMPAT_ECOSYSTEM.map((item) => (
              <BrandCard key={`a-${item.name}`} item={item} />
            ))}
          </div>
          <div aria-hidden="true" className="flex shrink-0 items-stretch gap-4 pr-4">
            {COMPAT_ECOSYSTEM.map((item) => (
              <BrandCard key={`b-${item.name}`} item={item} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
