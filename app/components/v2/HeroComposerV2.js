"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Layers, Wand2 } from "lucide-react";
import AppLink from "../AppLink";
import { trackEvent } from "../../lib/analytics";

const CYCLING_PHRASES = [
  "in seconds.",
  "with AI & 3D CAD.",
  "with zero scrap.",
];

const COMPOSER_MODES = [
  { id: "cut-engrave", label: "Cut Vector SVG", type: "ai" },
  { id: "layered", label: "Layered 3D Vector", type: "ai" },
  { id: "photo-svg", label: "Photo → Laser SVG", type: "route", href: "/tools/photo-to-svg" },
  { id: "box-cad", label: "3D Box CAD", type: "route", href: "/tools/box-generator" },
];

const IDEA_CHIPS = [
  {
    label: "Geometric wolf emblem",
    prompt: "Geometric polygonal wolf head emblem framed in an octagonal border, clean closed cut contours",
    mode: "cut-engrave",
  },
  {
    label: "Layered mountain sign",
    prompt: "Three-layer wooden mountain landscape with pine trees inside a circular ring for laser wall art",
    mode: "layered",
  },
  {
    label: "Celtic mandala coaster",
    prompt: "Intricate symmetrical sacred geometry mandala coaster pattern with bold laser cut bridges",
    mode: "cut-engrave",
  },
  {
    label: "3D birdhouse CAD",
    prompt: "Parametric 3mm Baltic birch interlocking birdhouse",
    mode: "route",
    href: "/tools/birdhouse-generator",
  },
  {
    label: "Living hinge box",
    prompt: "Curved kerf-compensated living hinge wooden gift box",
    mode: "route",
    href: "/tools/living-hinge",
  },
  {
    label: "Photo → Laser stencil",
    prompt: "Convert portrait or car photo to cut-ready SVG",
    mode: "route",
    href: "/tools/photo-to-svg",
  },
];

export default function HeroComposerV2({ onSubmitPrompt }) {
  const router = useRouter();
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [prompt, setPrompt] = useState("");
  const [selectedMode, setSelectedMode] = useState("cut-engrave");

  useEffect(() => {
    const id = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % CYCLING_PHRASES.length);
    }, 3000);
    return () => clearInterval(id);
  }, []);

  const handleGenerate = (e) => {
    e.preventDefault();
    const activeModeObj = COMPOSER_MODES.find((m) => m.id === selectedMode);
    if (activeModeObj?.type === "route") {
      trackEvent("hero_composer_route", { mode: selectedMode, destination: activeModeObj.href });
      router.push(activeModeObj.href);
      return;
    }

    const finalPrompt =
      prompt.trim() ||
      "Geometric polygonal wolf head emblem framed in an octagonal border, clean closed cut contours";
    trackEvent("hero_composer_generate", { mode: selectedMode, has_custom_prompt: Boolean(prompt.trim()) });
    if (onSubmitPrompt) {
      onSubmitPrompt(finalPrompt, selectedMode);
    }
    const target = document.getElementById("laser-ai");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleChipClick = (chip) => {
    trackEvent("hero_chip_click", { chip: chip.label });
    if (chip.mode === "route" && chip.href) {
      router.push(chip.href);
      return;
    }
    setPrompt(chip.prompt);
    setSelectedMode(chip.mode);
    if (onSubmitPrompt) {
      onSubmitPrompt(chip.prompt, chip.mode);
    }
  };

  const activeModeObj = COMPOSER_MODES.find((m) => m.id === selectedMode);

  return (
    <section
      id="hero"
      className="relative pt-24 sm:pt-28 pb-16 sm:pb-20 bg-[#09090B] overflow-hidden border-b border-white/[0.08]"
    >
      {/* Subtle architectural spotlight above composer (single neutral tint, zero neon blur) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[300px] rounded-full bg-white/[0.04] blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.35) 1px, transparent 0)",
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center">
        {/* Clean Minimal Eyebrow Label (No pulsing AI dot) */}
        <p className="text-[11px] sm:text-xs font-mono font-medium uppercase tracking-[0.18em] text-[#A1A1AA] mb-4">
          Laser Workshop OS · Vectors, 3D CAD &amp; Nesting
        </p>

        {/* Crisp Pure-White Display Headline (Single Accent Word Only) */}
        <h1 className="text-4xl sm:text-5xl lg:text-[62px] font-black font-[Outfit] text-[#FAFAFA] leading-[1.04] tracking-[-0.03em]">
          Design &amp; Nest Laser Cut Files{" "}
          <span className="block mt-1 text-[#FE7733]">
            {CYCLING_PHRASES[phraseIdx]}
          </span>
        </h1>

        <p className="text-sm sm:text-base text-[#A1A1AA] max-w-2xl mx-auto mt-4 leading-relaxed">
          Turn text prompts or photos into cut-ready SVG &amp; DXF files, build parametric 3D press-fit boxes, pack every plywood sheet tightly, and quote client jobs from one workspace.
        </p>

        {/* Clean Industrial Prompt Composer */}
        <form
          onSubmit={handleGenerate}
          className="mt-7 max-w-3xl mx-auto rounded-2xl border border-white/[0.12] bg-[#131316] p-3 sm:p-4 shadow-[0_24px_64px_rgba(0,0,0,0.65)] text-left"
        >
          <label htmlFor="hero-prompt-input" className="sr-only">
            Describe the laser design you want to generate
          </label>
          <textarea
            id="hero-prompt-input"
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe a laser cut or engrave design (e.g., Layered wolf emblem)..."
            className="w-full min-h-[60px] sm:min-h-[52px] resize-none bg-transparent text-[#FAFAFA] placeholder-[#71717A] text-sm sm:text-base px-2 py-1.5 focus:outline-none"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 mt-1 border-t border-white/[0.08]">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Tool or vector mode">
              {COMPOSER_MODES.map((m) => {
                const active = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#FAFAFA] text-[#09090B]"
                        : "bg-white/[0.04] text-[#A1A1AA] hover:text-[#FAFAFA] border border-white/[0.08]"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[40px] rounded-xl bg-[#FE7733] hover:bg-[#E56625] text-[#09090B] font-extrabold text-sm font-[Outfit] transition-colors cursor-pointer flex-shrink-0"
            >
              <Wand2 size={15} aria-hidden="true" />
              <span>
                {activeModeObj?.type === "route" ? "Open Tool" : "Generate"}
              </span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* Quiet Quick-Start Chips */}
        <div className="mt-4 max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mr-1">
            Try:
          </span>
          {IDEA_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => handleChipClick(chip)}
              className="px-3 py-1 rounded-lg text-xs text-[#A1A1AA] hover:text-[#FAFAFA] bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] transition-colors cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Crisp Flat CTAs (No Neon Shadow) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 mt-7">
          <AppLink
            queryParams={{ mode: "signup" }}
            eventName="hero_primary_cta_click"
            eventMeta={{ destination: "app.0machine.com", position: "hero_v2" }}
            trackSignupStart
            signupSource="hero_primary_cta"
            className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 min-h-[50px] rounded-xl bg-[#FE7733] hover:bg-[#E56625] text-[#09090B] font-extrabold text-sm sm:text-base font-[Outfit] transition-colors active:scale-[0.99]"
          >
            <span>Start Free — No Credit Card</span>
            <ArrowRight size={17} aria-hidden="true" />
          </AppLink>

          <a
            href="/tools"
            onClick={() =>
              trackEvent("hero_secondary_cta_click", {
                destination: "/tools",
                position: "hero_v2",
              })
            }
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[50px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.12] text-[#FAFAFA] font-bold text-sm sm:text-base font-[Outfit] transition-colors"
          >
            <Layers size={16} className="text-[#A1A1AA]" aria-hidden="true" />
            <span>Explore Free 3D CAD Tools</span>
          </a>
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
