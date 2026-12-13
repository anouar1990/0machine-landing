"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const REAL_WORLD_PROJECTS = [
  {
    title: "Layered Wood Wall Art & Signs",
    desc: "Multi-layer Baltic birch wolf, mountain, and geometric home decor cut cleanly with closed SVG contours.",
    image: "/assets/v2/v2-craft-birch-layered.webp",
    alt: "Multi-layer laser-cut Baltic birch geometric mountain and wolf wall art emblem",
    tag: "AI Vector Studio",
    href: "#laser-ai",
  },
  {
    title: "Slate & Walnut Portrait Engraving",
    desc: "High-contrast engraved slate plaques, walnut boards, and leather gifts from regular studio photos.",
    image: "/assets/v2/v2-craft-slate-engrave.webp",
    alt: "Laser-engraved lion portrait on matte black slate stone plaque beside walnut board",
    tag: "Photo → Laser SVG",
    href: "/tools/photo-to-svg",
  },
  {
    title: "Press-Fit Boxes & 3D Enclosures",
    desc: "Finger-joint boxes, curved living-hinge lids, and snap-fit 3D birdhouses dialed to your exact sheet kerf.",
    image: "/assets/v2/v2-craft-cad-boxes.webp",
    alt: "Finger-joint Baltic birch box with curved living hinge lid beside interlocking wooden birdhouse",
    tag: "Parametric 3D CAD",
    href: "/tools/box-generator",
  },
  {
    title: "High-Yield Nested Production Sheets",
    desc: "Pack mechanical brackets, batch keychains, and signage tightly across full sheets to minimize scrap.",
    image: "/assets/v2/v2-craft-nested-sheet.webp",
    alt: "3mm Baltic birch sheet on dark honeycomb laser cutter bed with tightly nested brackets and gears",
    tag: "True-Shape Nesting",
    href: "/tools/nesting",
  },
];

export default function RealWorldCraftV2() {
  return (
    <section
      id="real-world-craft"
      className="py-16 sm:py-24 bg-[#090B0A] border-b border-white/[0.08]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
            Built For Real Physical Products
          </span>
          <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.025em] mt-2">
            From Screen to Laser Bed. Perfect For Every Job.
          </h2>
          <p className="text-sm sm:text-base text-[#AAB4C4] mt-2">
            Whether you cut custom Etsy gifts, engraved slate keepsakes, or batch production brackets — 0Machine outputs machine-ready geometry.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {REAL_WORLD_PROJECTS.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="group rounded-2xl overflow-hidden border border-white/12 hover:border-[#B1FA63]/55 bg-[#141513] flex flex-col justify-between transition-all shadow-xl shadow-black/40"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0D0F0E]">
                <img
                  src={item.image}
                  alt={item.alt}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141513] via-transparent to-black/15 pointer-events-none" />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#090B0A]/85 border border-white/15 text-[10px] font-mono font-bold text-[#B1FA63]">
                  {item.tag}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-black font-[Outfit] text-[#FFFCE1] group-hover:text-[#FE7733] transition-colors flex items-center justify-between gap-2">
                    <span>{item.title}</span>
                    <ArrowUpRight size={15} className="text-[#AAB4C4] group-hover:text-[#FE7733] flex-shrink-0" aria-hidden="true" />
                  </h3>
                  <p className="text-xs sm:text-sm text-[#AAB4C4] mt-1.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
