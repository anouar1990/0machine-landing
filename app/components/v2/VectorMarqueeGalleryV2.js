"use client";

import { ArrowUpRight } from "lucide-react";
import { trackEvent } from "../../lib/analytics";

const ROW_ONE_SAMPLES = [
  {
    id: "wolf-geometric",
    src: "/assets/v2/svg-samples/svg-01-wolf-geometric.webp",
    title: "Geometric Wolf Emblem",
    category: "Wildlife",
    mode: "cut-engrave",
    prompt: "Geometric wolf head emblem enclosed inside an octagon border, bold closed cut lines",
  },
  {
    id: "floral-mandala",
    src: "/assets/v2/svg-samples/svg-02-floral-mandala.webp",
    title: "8-Fold Sacred Mandala",
    category: "Mandalas",
    mode: "layered",
    prompt: "An 8-fold sacred geometric floral mandala coaster with clean symmetrical cutouts",
  },
  {
    id: "mountain-compass",
    src: "/assets/v2/svg-samples/svg-03-mountain-compass.webp",
    title: "Mountain & Pine Compass",
    category: "Outdoors",
    mode: "cut-engrave",
    prompt: "Circular mountain range and pine forest emblem with a minimalist compass rose",
  },
  {
    id: "olive-wreath",
    src: "/assets/v2/svg-samples/svg-04-olive-wreath.webp",
    title: "Botanical Olive Wreath",
    category: "Botanical",
    mode: "cut-engrave",
    prompt: "Circular botanical olive branch wreath crest with symmetrical leaves and ribbon",
  },
  {
    id: "vintage-coupe",
    src: "/assets/v2/svg-samples/svg-05-vintage-coupe.webp",
    title: "Vintage Sports Coupe",
    category: "Automotive",
    mode: "cut-engrave",
    prompt: "Classic vintage sports coupe side-profile stencil with spoked wheels",
  },
  {
    id: "tree-of-life",
    src: "/assets/v2/svg-samples/svg-06-tree-of-life.webp",
    title: "Celtic Tree of Life",
    category: "Wall Decor",
    mode: "layered",
    prompt: "Circular Celtic Tree of Life medallion with intertwined roots and canopy branches",
  },
  {
    id: "stag-diamond",
    src: "/assets/v2/svg-samples/svg-07-stag-diamond.webp",
    title: "Stag Head in Diamond",
    category: "Wildlife",
    mode: "layered",
    prompt: "Symmetrical stag deer head with antlers framed inside an angular diamond border",
  },
  {
    id: "coffee-crest",
    src: "/assets/v2/svg-samples/svg-08-coffee-crest.webp",
    title: "Artisan Espresso Crest",
    category: "Signage",
    mode: "cut-engrave",
    prompt: "Artisan coffee cup on saucer with rising steam ribbons inside a circular crest",
  },
  {
    id: "koi-medallion",
    src: "/assets/v2/svg-samples/svg-09-koi-medallion.webp",
    title: "Twin Koi Medallion",
    category: "Eastern Art",
    mode: "cut-engrave",
    prompt: "Twin Japanese koi fish swimming in a circular yin-yang medallion",
  },
  {
    id: "celestial-moth",
    src: "/assets/v2/svg-samples/svg-10-celestial-moth.webp",
    title: "Celestial Luna Moth",
    category: "Celestial",
    mode: "cut-engrave",
    prompt: "Symmetrical celestial Luna moth with crescent moon and geometric wing stars",
  },
];

const ROW_TWO_SAMPLES = [
  {
    id: "golden-retriever",
    src: "/assets/v2/svg-samples/svg-11-golden-retriever.webp",
    title: "Golden Retriever Portrait",
    category: "Pet Engraving",
    mode: "cut-engrave",
    prompt: "Golden retriever portrait in clean geometric vector line art for wood engraving",
  },
  {
    id: "dragon-shield",
    src: "/assets/v2/svg-samples/svg-12-dragon-shield.webp",
    title: "Coiled Dragon Shield",
    category: "Heraldry",
    mode: "layered",
    prompt: "Heraldic coiled dragon emblem inside a circular shield medallion",
  },
  {
    id: "world-globe",
    src: "/assets/v2/svg-samples/svg-13-world-globe.webp",
    title: "Nautical World Globe",
    category: "Travel",
    mode: "cut-engrave",
    prompt: "Stylized world map globe with latitude rings and a small nautical compass rose",
  },
  {
    id: "geometric-lotus",
    src: "/assets/v2/svg-samples/svg-14-geometric-lotus.webp",
    title: "Geometric Lotus Ornament",
    category: "Floral & Zen",
    mode: "layered",
    prompt: "Layered geometric lotus flower ornament with scalloped petals and clean cutouts",
  },
  {
    id: "geometric-owl",
    src: "/assets/v2/svg-samples/svg-15-geometric-owl.webp",
    title: "Perched Barn Owl",
    category: "Wildlife",
    mode: "cut-engrave",
    prompt: "Perched barn owl silhouette with crisp geometric feather line-art on a branch",
  },
  {
    id: "snowflake-ornament",
    src: "/assets/v2/svg-samples/svg-16-snowflake-ornament.webp",
    title: "6-Point Snowflake Loop",
    category: "Ornaments",
    mode: "keychain",
    prompt: "Minimalist 6-point laser-cut snowflake ornament with a circular top hanging hole",
  },
  {
    id: "lighthouse-medallion",
    src: "/assets/v2/svg-samples/svg-17-lighthouse-medallion.webp",
    title: "Coastal Lighthouse Crest",
    category: "Coastal",
    mode: "cut-engrave",
    prompt: "Coastal lighthouse on a rocky cliff with ocean waves and sun rays inside a circle",
  },
  {
    id: "botanical-rose",
    src: "/assets/v2/svg-samples/svg-18-botanical-rose.webp",
    title: "Botanical Blooming Rose",
    category: "Botanical",
    mode: "cut-engrave",
    prompt: "Botanical blooming rose on a single stem with leaves in bold engraving line art",
  },
  {
    id: "cafe-racer",
    src: "/assets/v2/svg-samples/svg-19-cafe-racer.webp",
    title: "Cafe Racer Motorcycle",
    category: "Automotive",
    mode: "cut-engrave",
    prompt: "Classic cafe racer motorcycle side-profile stencil with spoked wheels",
  },
  {
    id: "steampunk-gears",
    src: "/assets/v2/svg-samples/svg-20-steampunk-gears.webp",
    title: "Clockwork Gears Ring",
    category: "Mechanical",
    mode: "layered",
    prompt: "Interlocking mechanical clockwork gears inside a crisp circular precision ring",
  },
];

function MarqueeCard({ item, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="group shrink-0 w-44 sm:w-52 rounded-lg border border-white/[0.1] bg-[#131316] overflow-hidden text-left transition-all duration-200 hover:border-[#FE7733] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]"
      title={`Load prompt: ${item.prompt}`}
    >
      <div className="relative aspect-square w-full bg-[#FFFFFF] p-2.5 overflow-hidden">
        <img
          src={item.src}
          alt={`${item.title} — 1:1 black-on-white laser cut SVG sample`}
          width={512}
          height={512}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span className="pointer-events-none absolute top-2 right-2 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider bg-[#09090B]/85 text-zinc-100 border border-white/[0.12]">
          SVG
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] px-3 py-2.5">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FE7733]">
            {item.category}
          </div>
          <div className="truncate text-xs font-medium text-zinc-100 group-hover:text-white">
            {item.title}
          </div>
        </div>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-500 transition-colors group-hover:text-[#FE7733]" />
      </div>
    </button>
  );
}

function MarqueeRow({ items, direction = "left", onSelect }) {
  const animationClass = direction === "left" ? "animate-marquee-left" : "animate-marquee-right";

  return (
    <div className="marquee-track relative w-full overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-24 bg-gradient-to-r from-[#09090B] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-24 bg-gradient-to-l from-[#09090B] to-transparent"
      />
      <div className={animationClass}>
        <div className="flex shrink-0 items-stretch gap-4 pr-4">
          {items.map((item) => (
            <MarqueeCard key={`a-${item.id}`} item={item} onSelect={onSelect} />
          ))}
        </div>
        <div aria-hidden="true" className="flex shrink-0 items-stretch gap-4 pr-4">
          {items.map((item) => (
            <MarqueeCard key={`b-${item.id}`} item={item} onSelect={onSelect} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function VectorMarqueeGalleryV2({ onSelectSample }) {
  const handleSelect = (item) => {
    trackEvent("ai_gallery_sample_click", {
      sample_id: item.id,
      category: item.category,
      mode: item.mode,
    });
    if (onSelectSample) {
      onSelectSample(item.prompt, item.mode);
    }
    const target = document.getElementById("laser-ai");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="mt-12 sm:mt-16" aria-label="Sample AI-generated cut-ready SVG vector library">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 mb-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733]">
            GENERATED WITH 0MACHINE AI · 20 CATEGORIES
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            Click any 1:1 SVG output below to load its prompt into the generator above.
          </p>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500">
          Closed Contours · DXF Ready
        </span>
      </div>

      <div className="space-y-4">
        <MarqueeRow items={ROW_ONE_SAMPLES} direction="left" onSelect={handleSelect} />
        <MarqueeRow items={ROW_TWO_SAMPLES} direction="right" onSelect={handleSelect} />
      </div>
    </div>
  );
}
