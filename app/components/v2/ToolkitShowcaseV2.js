"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers, Cpu } from "lucide-react";
import AppLink from "../AppLink";
import { trackEvent } from "../../lib/analytics";

const DESIGN_AND_CAD_CARDS = [
  {
    id: "ai-vector-studio",
    tag: "TEXT TO VECTOR",
    title: "AI Laser Vector Studio",
    desc: "Generate closed cut contours and engrave paths tuned for LightBurn and Ruida.",
    image: "/assets/v2/v2-tool-ai-studio.webp",
    alt: "Laser-cut matte black acrylic and Baltic birch mandala coasters and botanical stencils",
    href: "#laser-ai",
    badge: "Live Demo",
  },
  {
    id: "photo-to-svg",
    tag: "2-STAGE AI PIPELINE",
    title: "Photo → Laser SVG & DXF",
    desc: "Turn portraits, pets, cars, or sketches into layered CUT, SCORE & ENGRAVE vectors.",
    image: "/assets/demos/lion-stencil.webp",
    alt: "High-contrast stencil artwork ready for laser vector tracing",
    href: "/tools/photo-to-svg",
    badge: "Free / Credits",
  },
  {
    id: "birdhouse-cad",
    tag: "PARAMETRIC 3D",
    title: "3D Birdhouse CAD",
    desc: "Set material thickness and roof pitch to export snap-fit 6-part DXF & SVG plans.",
    image: "/assets/nanobanana/parametric-3d-cad.webp",
    alt: "Laser-cut 3mm Baltic birch 3D birdhouse and finger-jointed box CAD model",
    href: "/tools/birdhouse-generator",
    badge: "Free Tool",
  },
  {
    id: "box-cad",
    tag: "KERF COMPENSATED",
    title: "Finger-Joint Box Generator",
    desc: "Build press-fit wooden or acrylic enclosures with exact kerf allowance (0.05–0.5 mm).",
    image: "/assets/v2/v2-craft-cad-boxes.webp",
    alt: "Precision finger-jointed birch box with living hinge lid and interlocking birdhouse",
    href: "/tools/box-generator",
    badge: "Free Tool",
  },
  {
    id: "living-hinge",
    tag: "FLEXIBLE WOOD",
    title: "Living Hinge Patterner",
    desc: "Generate bendable lattice kerf cuts for curved lamp shades, journals, and curved lids.",
    image: "/assets/blog/laser-cut-living-hinge-patterns-guide.jpg",
    alt: "Curved laser-cut living hinge bent birch plywood profile",
    href: "/tools/living-hinge",
    badge: "Free Tool",
  },
  {
    id: "power-matrix",
    tag: "CALIBRATION",
    title: "Power & Speed Test Grid",
    desc: "Create custom 10×10 diode & CO2 speed/power test grids before risking expensive sheets.",
    image: "/assets/blog/laser-test-matrix-power-speed-grid.jpg",
    alt: "Laser cutting speed and power calibration matrix engraved on plywood",
    href: "/tools/test-matrix",
    badge: "Free Tool",
  },
];

const WORKSHOP_OS_CARDS = [
  {
    id: "nesting-engine",
    tag: "SCRAP REDUCTION",
    title: "True-Shape Sheet Nesting",
    desc: "Pack irregular DXF/SVG parts inside full sheets and cutouts automatically (up to 25 parts Starter, Unlimited Pro).",
    image: "/assets/v2/v2-craft-nested-sheet.webp",
    alt: "Overhead view of tightly nested mechanical brackets on a 3mm birch sheet",
    href: "/tools/nesting",
    badge: "Starter & Pro",
  },
  {
    id: "cost-calculator",
    tag: "PRICING ENGINE",
    title: "Job Cost & Profit Calculator",
    desc: "Calculate real sheet area cost, laser machine runtime, consumables, and retail margin in seconds.",
    image: "/assets/v2/v2-tool-workshop-os.webp",
    alt: "Laser fabrication material swatches beside digital calipers and alignment squares",
    href: "/calculator",
    badge: "Free Tool",
  },
  {
    id: "design-vault",
    tag: "COMMERCIAL FILES",
    title: "Commercial Design Vault",
    desc: "Download cut-tested mandalas, clocks, wall art, and box bundles — including 3 Free Sample Commercial Packs.",
    image: "/assets/nanobanana/commercial-vault-flatlay.webp",
    alt: "Curated flat-lay of laser-cut birch earrings, wall clocks, and decorative coasters",
    href: "/designs",
    badge: "3 Free Packs",
  },
  {
    id: "workshop-os",
    tag: "SHOP MANAGEMENT",
    title: "Orders, Inventory & Quotes",
    desc: "Manage client profiles, sheet stock, machine presets, PDF invoices, and 1-click WhatsApp quotes.",
    image: "/assets/nanobanana/workshop-os-bench.webp",
    alt: "Organized laser workshop station displaying order tracking and material inventory",
    href: "APP_SIGNUP",
    badge: "Workshop OS",
  },
];

export default function ToolkitShowcaseV2() {
  const [activeTab, setActiveTab] = useState("cad");
  const cards = activeTab === "cad" ? DESIGN_AND_CAD_CARDS : WORKSHOP_OS_CARDS;

  return (
    <section
      id="workshop-os"
      className="relative py-16 sm:py-24 bg-[#0B0D0C] border-b border-white/[0.08] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
              Complete Laser Toolkit
            </span>
            <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.025em] mt-2">
              Two Halves. One Operating System.
            </h2>
            <p className="text-sm sm:text-base text-[#AAB4C4] max-w-xl mt-2">
              Switch between your design creation engines and your workshop production tools — every file flows straight into nesting, costing, and quoting.
            </p>
          </div>

          {/* VectorWitch-Style 2-Tab Switcher */}
          <div
            role="tablist"
            aria-label="0Machine platform categories"
            className="inline-flex p-1.5 rounded-full bg-[#141513] border border-white/12 self-start lg:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "cad"}
              onClick={() => setActiveTab("cad")}
              className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold font-[Outfit] transition-all cursor-pointer ${
                activeTab === "cad"
                  ? "bg-[#FE7733] text-[#0E100F] shadow-sm"
                  : "text-[#AAB4C4] hover:text-white"
              }`}
            >
              <Cpu size={14} aria-hidden="true" />
              <span>AI &amp; Parametric CAD (6)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "os"}
              onClick={() => setActiveTab("os")}
              className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold font-[Outfit] transition-all cursor-pointer ${
                activeTab === "os"
                  ? "bg-[#B1FA63] text-[#0E100F] shadow-sm"
                  : "text-[#AAB4C4] hover:text-white"
              }`}
            >
              <Layers size={14} aria-hidden="true" />
              <span>Nesting &amp; Workshop OS (4)</span>
            </button>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            activeTab === "cad" ? "lg:grid-cols-3" : "lg:grid-cols-2"
          } gap-5`}
        >
          {cards.map((card) => {
            const inner = (
              <article className="h-full rounded-2xl overflow-hidden border border-white/12 hover:border-[#FE7733]/60 bg-[#141513] flex flex-col justify-between transition-all group shadow-xl shadow-black/40">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0D0F0E]">
                  <img
                    src={card.image}
                    alt={card.alt}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141513] via-transparent to-black/20 pointer-events-none" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#090B0A]/85 border border-white/15 text-[10px] font-mono font-bold text-[#FFFCE1]">
                    {card.tag}
                  </span>
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#090B0A]/88 backdrop-blur-md border border-[#B1FA63]/45 text-[10px] font-mono font-bold text-[#B1FA63]">
                    {card.badge}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-lg font-black font-[Outfit] text-[#FFFCE1] group-hover:text-[#FE7733] transition-colors flex items-center justify-between gap-2">
                      <span>{card.title}</span>
                      <ArrowUpRight size={17} className="text-[#AAB4C4] group-hover:text-[#FE7733] flex-shrink-0" aria-hidden="true" />
                    </h3>
                    <p className="text-sm text-[#AAB4C4] mt-1.5 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                </div>
              </article>
            );

            if (card.href === "APP_SIGNUP") {
              return (
                <AppLink
                  key={card.id}
                  queryParams={{ mode: "signup" }}
                  trackSignupStart
                  signupSource="v2_toolkit_workshop_os"
                  className="block h-full"
                >
                  {inner}
                </AppLink>
              );
            }

            if (card.href.startsWith("#")) {
              return (
                <a
                  key={card.id}
                  href={card.href}
                  onClick={() => trackEvent("v2_toolkit_card_click", { card: card.id })}
                  className="block h-full"
                >
                  {inner}
                </a>
              );
            }

            return (
              <Link
                key={card.id}
                href={card.href}
                onClick={() => trackEvent("v2_toolkit_card_click", { card: card.id })}
                className="block h-full"
              >
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
