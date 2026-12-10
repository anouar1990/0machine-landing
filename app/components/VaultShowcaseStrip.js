"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { trackEvent } from "../lib/analytics";

const SHOWCASE_ITEMS = [
  {
    title: "6-Layer Forest Bear",
    tag: "3D Layered · SVG/DXF",
    img: "/assets/designs/animal_bear_multilayer.webp",
  },
  {
    title: "3D Mechanical Globe",
    tag: "Press-Fit · SVG/DXF",
    img: "/assets/designs/3d_puzzle_globe.webp",
  },
  {
    title: "Gear & Hinge Clock",
    tag: "Home Decor · SVG/DXF",
    img: "/assets/designs/wall_clock.webp",
  },
  {
    title: "Layered World Map",
    tag: "Wall Art · SVG/DXF",
    img: "/assets/designs/world_map.webp",
  },
  {
    title: "5-Tier Shadowbox Rose",
    tag: "3D Mandala · SVG/DXF",
    img: "/assets/designs/layered_rose.webp",
  },
  {
    title: "Floral & Geometric Earrings",
    tag: "Jewelry · SVG/DXF",
    img: "/assets/designs/earring_bundle.webp",
  },
];

export default function VaultShowcaseStrip() {
  return (
    <section
      id="designs-vault"
      className="relative py-14 sm:py-20 bg-[#0B0D0C] border-b border-white/[0.08] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
          <div>
            <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#B1FA63]">
              Cut &amp; Sell Physical Products
            </span>
            <h2 className="text-2xl sm:text-3xl font-black font-[Outfit] text-[#FFFCE1] tracking-tight mt-1">
              Ready-to-Cut Files Inside Your Workspace.
            </h2>
          </div>

          <Link
            href="/designs"
            onClick={() =>
              trackEvent("design_vault_click", {
                action: "strip_view_all",
                destination: "/designs",
              })
            }
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FE7733] hover:text-[#FFA266] font-[Outfit] self-start sm:self-auto"
          >
            <span>Explore Design Vault</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {SHOWCASE_ITEMS.map((item) => (
            <Link
              key={item.title}
              href="/designs"
              onClick={() =>
                trackEvent("design_vault_click", {
                  action: "strip_card_click",
                  pack: item.title,
                })
              }
              className="group rounded-2xl overflow-hidden border border-white/10 hover:border-[#FE7733]/60 bg-[#131614] transition-colors"
            >
              <div className="aspect-square overflow-hidden bg-[#0E100F]">
                <img
                  src={item.img}
                  alt={`${item.title} laser-cut wooden design`}
                  width={320}
                  height={320}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-3">
                <div className="text-[10px] font-mono text-[#B1FA63] truncate">
                  {item.tag}
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-[#FFFCE1] font-[Outfit] truncate mt-0.5">
                  {item.title}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
