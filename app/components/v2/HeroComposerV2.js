"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ImagePlus,
  LayoutGrid,
  Wand2,
} from "lucide-react";
import AppLink from "../AppLink";
import CursorSmokeTrail from "./CursorSmokeTrail";
import HeroLaserHeadline from "./HeroLaserHeadline";
import { trackEvent } from "../../lib/analytics";

const CYCLING_PHRASES = [
  "in seconds.",
  "with AI & 3D CAD.",
  "with zero scrap.",
];

const STYLE_GROUPS = [
  {
    heading: "Vector Cut Styles",
    items: [
      {
        id: "cut-vector",
        label: "Cut Vector",
        mode: "cut-engrave",
        thumb: "/assets/v2/svg-samples/svg-01-wolf-geometric.webp",
        styleHint: "clean closed vector cut lines",
      },
      {
        id: "layered-3d",
        label: "Layered 3D",
        mode: "layered",
        thumb: "/assets/v2/svg-samples/svg-07-stag-diamond.webp",
        styleHint: "3-layer stacked shadowbox vector",
      },
      {
        id: "keychain-loop",
        label: "Keychain Loop",
        mode: "keychain",
        thumb: "/assets/v2/svg-samples/svg-16-snowflake-ornament.webp",
        styleHint: "laser keychain with 3.5mm hanging hole",
      },
      {
        id: "mandala",
        label: "Mandala",
        mode: "layered",
        thumb: "/assets/v2/svg-samples/svg-02-floral-mandala.webp",
        styleHint: "symmetrical sacred geometry mandala",
      },
      {
        id: "botanical",
        label: "Botanical",
        mode: "cut-engrave",
        thumb: "/assets/v2/svg-samples/svg-18-botanical-rose.webp",
        styleHint: "clean botanical line art stencil",
      },
      {
        id: "wildlife",
        label: "Wildlife Stencil",
        mode: "cut-engrave",
        thumb: "/assets/v2/svg-samples/svg-15-geometric-owl.webp",
        styleHint: "bold wildlife stencil with connected bridges",
      },
    ],
  },
  {
    heading: "Engraving & Emblem Styles",
    items: [
      {
        id: "outline-crest",
        label: "Outline Crest",
        mode: "cut-engrave",
        thumb: "/assets/v2/svg-samples/svg-03-mountain-compass.webp",
        styleHint: "circular mountain emblem outline",
      },
      {
        id: "pet-portrait",
        label: "Pet Portrait",
        mode: "cut-engrave",
        thumb: "/assets/v2/svg-samples/svg-11-golden-retriever.webp",
        styleHint: "clean pet portrait line-art engraving",
      },
      {
        id: "automotive",
        label: "Automotive",
        mode: "cut-engrave",
        thumb: "/assets/v2/svg-samples/svg-05-vintage-coupe.webp",
        styleHint: "side-profile vehicle silhouette stencil",
      },
      {
        id: "celtic-knot",
        label: "Celtic Knot",
        mode: "layered",
        thumb: "/assets/v2/svg-samples/svg-06-tree-of-life.webp",
        styleHint: "intertwined Celtic Tree of Life medallion",
      },
      {
        id: "eastern-art",
        label: "Eastern Art",
        mode: "cut-engrave",
        thumb: "/assets/v2/svg-samples/svg-09-koi-medallion.webp",
        styleHint: "twin koi medallion line art",
      },
      {
        id: "clockwork",
        label: "Clockwork CAD",
        mode: "layered",
        thumb: "/assets/v2/svg-samples/svg-20-steampunk-gears.webp",
        styleHint: "interlocking mechanical gears ring",
      },
    ],
  },
];

const ALL_STYLES = STYLE_GROUPS.flatMap((g) => g.items);

const FREE_TOOL_GROUPS = [
  {
    heading: "Engraving & Gift Tools",
    items: [
      {
        id: "halftone",
        label: "Halftone",
        href: "/tools/halftone-generator",
        thumb: "/assets/tools-compare/halftone-after.webp",
      },
      {
        id: "depth-map",
        label: "Depth Map 3D",
        href: "/tools/depth-map",
        thumb: "/assets/tools-compare/depth-map-after.webp",
      },
      {
        id: "puzzle",
        label: "Jigsaw Puzzle",
        href: "/tools/puzzle-maker",
        thumb: "/assets/tools-compare/puzzle-after.webp",
      },
      {
        id: "crossword",
        label: "Family Crossword",
        href: "/tools/family-crossword",
        thumb: "/assets/tools-compare/crossword-after.webp",
      },
      {
        id: "photo-to-svg",
        label: "Photo → SVG",
        href: "/tools/photo-to-svg",
        thumb: "/assets/tools-compare/photo-to-svg-after.webp",
      },
      {
        id: "image-to-dxf",
        label: "Image → DXF",
        href: "/tools/image-to-dxf",
        thumb: "/assets/tools-compare/image-to-dxf-after.webp",
      },
    ],
  },
  {
    heading: "Parametric CAD & Workshop",
    items: [
      {
        id: "box-cad",
        label: "Box CAD",
        href: "/tools/box-generator",
        thumb: "/assets/tools-compare/box-after.webp",
      },
      {
        id: "birdhouse",
        label: "3D Birdhouse",
        href: "/tools/birdhouse-generator",
        thumb: "/assets/tools-compare/birdhouse-after.webp",
      },
      {
        id: "living-hinge",
        label: "Living Hinge",
        href: "/tools/living-hinge",
        thumb: "/assets/tools-compare/living-hinge-after.webp",
      },
      {
        id: "test-matrix",
        label: "Test Matrix",
        href: "/tools/test-matrix",
        thumb: "/assets/tools-compare/test-matrix-after.webp",
      },
      {
        id: "nesting",
        label: "Sheet Nesting",
        href: "/tools/nesting",
        thumb: "/assets/tools-compare/nesting-after.webp",
      },
      {
        id: "calculator",
        label: "Cost Calculator",
        href: "/calculator",
        thumb: "/assets/tools-compare/calculator-after.webp",
      },
    ],
  },
];

const TYPED_PROMPTS = [
  "Geometric wolf emblem",
  "Layered mountain sign",
  "Celtic mandala coaster",
  "3D birdhouse CAD",
  "Living hinge box",
  "Photo → Laser stencil",
];

export default function HeroComposerV2({ onSubmitPrompt }) {
  const composerRef = useRef(null);

  const [phraseIdx, setPhraseIdx] = useState(0);
  const [prompt, setPrompt] = useState("");
  const [typedPlaceholder, setTypedPlaceholder] = useState(TYPED_PROMPTS[0]);
  const [selectedStyleId, setSelectedStyleId] = useState("cut-vector");
  const [openPopover, setOpenPopover] = useState(null); // null | "style" | "tools"

  useEffect(() => {
    if (prompt.length > 0) return undefined;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    let promptIndex = 0;
    let charIndex = TYPED_PROMPTS[0].length;
    let isDeleting = true;
    let timerId = null;

    const tick = () => {
      const full = TYPED_PROMPTS[promptIndex];

      if (!isDeleting) {
        charIndex += 1;
        setTypedPlaceholder(`${full.slice(0, charIndex)}|`);
        if (charIndex >= full.length) {
          isDeleting = true;
          timerId = window.setTimeout(tick, 1600);
          return;
        }
        timerId = window.setTimeout(tick, 55);
      } else {
        charIndex = Math.max(0, charIndex - 1);
        setTypedPlaceholder(charIndex > 0 ? `${full.slice(0, charIndex)}|` : "|");
        if (charIndex === 0) {
          isDeleting = false;
          promptIndex = (promptIndex + 1) % TYPED_PROMPTS.length;
          timerId = window.setTimeout(tick, 320);
          return;
        }
        timerId = window.setTimeout(tick, 32);
      }
    };

    timerId = window.setTimeout(tick, 1600);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [prompt.length]);

  useEffect(() => {
    const id = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % CYCLING_PHRASES.length);
    }, 3000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!openPopover) return undefined;
    const handleOutside = (e) => {
      if (composerRef.current && !composerRef.current.contains(e.target)) {
        setOpenPopover(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpenPopover(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [openPopover]);

  const activeStyle =
    ALL_STYLES.find((s) => s.id === selectedStyleId) || ALL_STYLES[0];

  const handleGenerate = (e) => {
    e.preventDefault();
    setOpenPopover(null);
    const basePrompt =
      prompt.trim() ||
      "Geometric polygonal wolf head emblem framed in an octagonal border, clean closed cut contours";
    const finalPrompt =
      activeStyle.styleHint && !basePrompt.toLowerCase().includes(activeStyle.label.toLowerCase())
        ? `${basePrompt} — ${activeStyle.styleHint}`
        : basePrompt;

    trackEvent("hero_composer_generate", {
      style: activeStyle.id,
      mode: activeStyle.mode,
      has_custom_prompt: Boolean(prompt.trim()),
    });

    if (onSubmitPrompt) {
      onSubmitPrompt(finalPrompt, activeStyle.mode);
    }
    const target = document.getElementById("laser-ai");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section
      id="hero"
      className="relative pt-24 sm:pt-28 pb-16 sm:pb-20 bg-[#09090B] overflow-x-clip border-b border-white/[0.08]"
    >
      {/* Clipped background glow + dot grid so upward popovers stay unclipped */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[300px] rounded-full bg-white/[0.04] blur-[110px]" />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.35) 1px, transparent 0)",
            backgroundSize: "32px 32px",
          }}
        />
      </div>

      {/* Welding sparks & smoke strictly scoped to the top Hero section */}
      <CursorSmokeTrail />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center">
        {/* Clean Minimal Eyebrow Label */}
        <p className="text-[11px] sm:text-xs font-mono font-medium uppercase tracking-[0.18em] text-[#A1A1AA] mb-4">
          Laser Workshop OS · Vectors, 3D CAD &amp; Nesting
        </p>

        {/* Animated Industrial Display Headline: Canvas Smoke, Laser-Traced "Design" & Auto-Nesting */}
        <HeroLaserHeadline phrase={CYCLING_PHRASES[phraseIdx]} />

        <p className="text-sm sm:text-base text-[#A1A1AA] max-w-2xl mx-auto mt-4 leading-relaxed">
          Turn text prompts or photos into cut-ready SVG &amp; DXF files, build parametric 3D press-fit boxes, pack every plywood sheet tightly, and quote client jobs from one workspace.
        </p>

        {/* Visual Prompt Composer with VectorWitch-style B&W Thumbnail Popovers */}
        <form
          ref={composerRef}
          onSubmit={handleGenerate}
          className="relative z-30 mt-8 max-w-3xl mx-auto rounded-2xl border border-white/[0.12] bg-[#131316] p-3 sm:p-4 text-left shadow-[0_20px_50px_rgba(0,0,0,0.6)] focus-within:border-white/[0.28] transition-colors"
        >
          <label htmlFor="hero-prompt-input" className="sr-only">
            Describe the laser design you want to generate
          </label>
          <textarea
            id="hero-prompt-input"
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={typedPlaceholder}
            className="w-full min-h-[60px] sm:min-h-[52px] resize-none bg-transparent text-[#FAFAFA] placeholder-[#A1A1AA]/80 text-sm sm:text-base px-2 py-1.5 focus:outline-none"
          />

          <div className="relative flex flex-wrap items-center justify-between gap-2.5 pt-3 mt-1 border-t border-white/[0.08]">
            {/* Left Toolbar Controls: Photo Shortcut + Visual Style Picker + Visual Free Tools Picker */}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/tools/photo-to-svg"
                onClick={() => trackEvent("hero_toolbar_upload_click", {})}
                title="Convert photo or sketch to laser SVG"
                aria-label="Upload photo to convert to laser SVG"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-white/[0.1] bg-[#16161A] text-zinc-300 hover:border-[#FE7733] hover:text-[#FE7733] transition-colors"
              >
                <ImagePlus size={17} />
              </Link>

              {/* Style Picker Button */}
              <button
                type="button"
                aria-expanded={openPopover === "style"}
                aria-haspopup="dialog"
                onClick={() => setOpenPopover((p) => (p === "style" ? null : "style"))}
                className={`inline-flex items-center gap-2.5 h-10 pl-1.5 pr-3 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  openPopover === "style"
                    ? "border-white/40 bg-[#1C1C22] text-white"
                    : "border-white/[0.1] bg-[#16161A] text-zinc-100 hover:border-white/25"
                }`}
              >
                <span className="w-7 h-7 rounded-lg bg-[#FFFFFF] p-0.5 overflow-hidden flex items-center justify-center shrink-0">
                  <img
                    src={activeStyle.thumb}
                    alt={activeStyle.label}
                    width={28}
                    height={28}
                    className="w-full h-full object-contain"
                  />
                </span>
                <span>{activeStyle.label}</span>
                <ChevronDown
                  size={14}
                  className={`text-zinc-400 transition-transform duration-200 ${
                    openPopover === "style" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Free Tools Visual Picker Button */}
              <button
                type="button"
                aria-expanded={openPopover === "tools"}
                aria-haspopup="dialog"
                onClick={() => setOpenPopover((p) => (p === "tools" ? null : "tools"))}
                className={`inline-flex items-center gap-2 h-10 px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  openPopover === "tools"
                    ? "border-white/40 bg-[#1C1C22] text-white"
                    : "border-white/[0.1] bg-[#16161A] text-zinc-200 hover:border-white/25 hover:text-white"
                }`}
              >
                <LayoutGrid size={15} className="text-zinc-400" />
                <span>Free Tools (12)</span>
                <ChevronDown
                  size={14}
                  className={`text-zinc-400 transition-transform duration-200 ${
                    openPopover === "tools" ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            {/* Right Generate CTA */}
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[40px] rounded-xl bg-[#FAFAFA] hover:bg-white text-[#09090B] font-extrabold text-sm font-[Outfit] transition-colors cursor-pointer flex-shrink-0 ml-auto sm:ml-0"
            >
              <Wand2 size={15} aria-hidden="true" />
              <span>Generate</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>

            {/* Floating Visual Popover: Choose Your Style */}
            {openPopover === "style" && (
              <div
                role="dialog"
                aria-label="Choose Your Style"
                className="absolute bottom-full left-0 mb-3 z-50 w-[min(470px,calc(100vw-2.5rem))] max-h-[410px] overflow-y-auto rounded-2xl border border-white/[0.14] bg-[#0C0C0F] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-bold font-[Outfit] text-white">
                    Choose Your Style
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    B&amp;W Cut &amp; Engrave
                  </span>
                </div>

                <div className="space-y-5">
                  {STYLE_GROUPS.map((group) => (
                    <div key={group.heading}>
                      <div className="text-xs font-medium text-zinc-400 mb-2.5">
                        {group.heading}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {group.items.map((item) => {
                          const isSelected = item.id === activeStyle.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setSelectedStyleId(item.id);
                                setOpenPopover(null);
                                trackEvent("hero_style_select", { style: item.id });
                              }}
                              className="group text-center focus:outline-none cursor-pointer"
                            >
                              <div
                                className={`relative aspect-square w-full rounded-xl p-1 transition-all ${
                                  isSelected
                                    ? "ring-2 ring-white/90 bg-white/10"
                                    : "border border-white/[0.1] hover:border-white/35 bg-[#131316]"
                                }`}
                              >
                                <div className="w-full h-full rounded-lg bg-[#FFFFFF] p-2 overflow-hidden flex items-center justify-center">
                                  <img
                                    src={item.thumb}
                                    alt={item.label}
                                    width={140}
                                    height={140}
                                    className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                                  />
                                </div>
                                {isSelected && (
                                  <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#D4D4D8] text-[#09090B] flex items-center justify-center shadow">
                                    <Check size={12} strokeWidth={3} />
                                  </span>
                                )}
                              </div>
                              <div
                                className={`mt-1.5 text-xs font-semibold transition-colors ${
                                  isSelected
                                    ? "text-white"
                                    : "text-zinc-300 group-hover:text-white"
                                }`}
                              >
                                {item.label}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Floating Visual Popover: Choose a Free Tool */}
            {openPopover === "tools" && (
              <div
                role="dialog"
                aria-label="Choose a Free Laser Tool"
                className="absolute bottom-full left-0 mb-3 z-50 w-[min(470px,calc(100vw-2.5rem))] max-h-[410px] overflow-y-auto rounded-2xl border border-white/[0.14] bg-[#0C0C0F] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-bold font-[Outfit] text-white">
                    Choose a Free Tool
                  </span>
                  <Link
                    href="/tools"
                    onClick={() => setOpenPopover(null)}
                    className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FE7733] hover:underline"
                  >
                    Open Full Hub →
                  </Link>
                </div>

                <div className="space-y-5">
                  {FREE_TOOL_GROUPS.map((group) => (
                    <div key={group.heading}>
                      <div className="text-xs font-medium text-zinc-400 mb-2.5">
                        {group.heading}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {group.items.map((item) => (
                          <Link
                            key={item.id}
                            href={item.href}
                            onClick={() => {
                              setOpenPopover(null);
                              trackEvent("hero_quick_tool_click", { tool: item.id });
                            }}
                            className="group text-center focus:outline-none"
                          >
                            <div className="relative aspect-[4/3] w-full rounded-xl border border-white/[0.1] group-hover:border-[#FE7733] bg-[#FFFFFF] overflow-hidden transition-colors">
                              <img
                                src={item.thumb}
                                alt={`${item.label} black and white preview`}
                                width={180}
                                height={135}
                                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                              />
                              <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#09090B]/85 text-zinc-200 group-hover:bg-[#FE7733] group-hover:text-[#09090B] flex items-center justify-center transition-colors">
                                <ArrowUpRight size={11} />
                              </span>
                            </div>
                            <div className="mt-1.5 text-xs font-semibold text-zinc-300 group-hover:text-[#FE7733] transition-colors">
                              {item.label}
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Crisp Single Transparent CTA with Orange Label */}
        <div className="flex items-center justify-center mt-7">
          <AppLink
            queryParams={{ mode: "signup" }}
            eventName="hero_primary_cta_click"
            eventMeta={{ destination: "app.0machine.com", position: "hero_v2" }}
            trackSignupStart
            signupSource="hero_primary_cta"
            className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 min-h-[50px] rounded-xl bg-transparent hover:bg-[#FE7733]/[0.08] border border-[#FE7733]/60 hover:border-[#FE7733] text-[#FE7733] font-extrabold text-sm sm:text-base font-[Outfit] transition-colors active:scale-[0.99]"
          >
            <span>Start Free — No Credit Card</span>
            <ArrowRight size={17} aria-hidden="true" />
          </AppLink>
        </div>

        {/* Concise Neutral Proof Points */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-6 text-xs sm:text-sm text-[#A1A1AA]">
          {[
            "LightBurn, xTool & Ruida ready",
            "AutoCAD R12 DXF + Hairline SVG",
            "True-Shape Sheet Nesting included",
          ].map((item) => (
            <span key={item} className="inline-flex items-center gap-1.5">
              <Check size={14} className="text-[#FAFAFA] flex-shrink-0" aria-hidden="true" />
              <span>{item}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
