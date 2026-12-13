"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Layers, Sparkles, Wand2 } from "lucide-react";
import AppLink from "../AppLink";
import { trackEvent } from "../../lib/analytics";

const CYCLING_PHRASES = [
  "in seconds",
  "with AI & 3D CAD",
  "with zero sheet scrap",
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
    }, 2800);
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
      className="relative pt-20 sm:pt-24 pb-12 sm:pb-16 bg-[#090B0A] overflow-hidden border-b border-white/[0.08]"
    >
      {/* Subtle Cosmic Grid & Atmospheric Warm Orange/Lime Glow (Zero External WebGL Overhead) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-gradient-to-r from-[#FE7733]/20 via-[#FE7733]/10 to-[#B1FA63]/16 blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,252,225,0.22) 1px, transparent 0)",
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center">
        {/* Eyebrow Pill */}
        <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-white/15 bg-white/[0.04] backdrop-blur-sm mb-4">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B1FA63] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#B1FA63]" />
          </span>
          <span className="text-[11px] sm:text-xs font-mono font-semibold uppercase tracking-widest text-[#FFFCE1]">
            Laser Workshop OS · AI Vectors + 3D CAD + Sheet Nesting
          </span>
        </div>

        {/* Centered H1 + Dynamic Type Highlight */}
        <h1 className="text-4xl sm:text-5xl lg:text-[62px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.03] tracking-[-0.03em]">
          Design &amp; Nest Laser Cut Files
          <span className="block mt-1 text-transparent bg-clip-text bg-gradient-to-r from-[#FE7733] via-[#FFA057] to-[#B1FA63]">
            {CYCLING_PHRASES[phraseIdx]}
          </span>
        </h1>

        <p className="text-sm sm:text-base text-[#AAB4C4] max-w-2xl mx-auto mt-3.5 leading-relaxed">
          Turn text prompts or photos into cut-ready SVG &amp; DXF files, build parametric 3D press-fit boxes, pack every plywood sheet tightly, and quote client jobs from one workspace.
        </p>

        {/* VectorWitch-Inspired Glassmorphic Prompt Composer */}
        <form
          onSubmit={handleGenerate}
          className="mt-6 max-w-3xl mx-auto rounded-3xl border border-white/15 bg-[#121513]/90 backdrop-blur-xl p-3 sm:p-3.5 shadow-[0_24px_80px_rgba(0,0,0,0.75)] text-left"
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
            className="w-full min-h-[60px] sm:min-h-[52px] resize-none bg-transparent text-[#FFFCE1] placeholder-[#7D899C] text-sm sm:text-base px-2 py-1.5 focus:outline-none"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 mt-1 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Tool or vector mode">
              {COMPOSER_MODES.map((m) => {
                const active = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-[#B1FA63] text-[#0E100F] font-bold"
                        : "bg-white/[0.05] text-[#AAB4C4] hover:text-white border border-white/10"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-full bg-[#FE7733] hover:bg-[#FF8B4D] text-[#0E100F] font-extrabold text-sm font-[Outfit] shadow-[0_0_24px_rgba(254,119,51,0.4)] transition-all cursor-pointer flex-shrink-0"
            >
              <Wand2 size={15} aria-hidden="true" />
              <span>
                {activeModeObj?.type === "route" ? "Open Tool" : "Generate"}
              </span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* Quick-Start Idea Chips */}
        <div className="mt-4 max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#9AA5B6] mr-1">
            Try an idea:
          </span>
          {IDEA_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => handleChipClick(chip)}
              className="px-3 py-1 rounded-full text-xs text-[#C6D0DF] hover:text-[#FFFCE1] bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-[#FE7733]/50 transition-colors cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Dual Primary / Secondary Conversion CTAs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 mt-6">
          <AppLink
            queryParams={{ mode: "signup" }}
            eventName="hero_primary_cta_click"
            eventMeta={{ destination: "app.0machine.com", position: "hero_v2" }}
            trackSignupStart
            signupSource="hero_primary_cta"
            className="inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[52px] rounded-full bg-[#FE7733] hover:bg-[#FF8B4D] text-[#0E100F] font-extrabold text-sm sm:text-base font-[Outfit] shadow-[0_0_36px_rgba(254,119,51,0.42)] hover:shadow-[0_0_48px_rgba(254,119,51,0.6)] transition-all active:scale-[0.98]"
          >
            <span>Start Free — No Credit Card</span>
            <ArrowRight size={18} aria-hidden="true" />
          </AppLink>

          <a
            href="/tools"
            onClick={() =>
              trackEvent("hero_secondary_cta_click", {
                destination: "/tools",
                position: "hero_v2",
              })
            }
            className="inline-flex items-center justify-center gap-2 px-6 py-4 min-h-[52px] rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 hover:border-[#B1FA63]/60 text-[#FFFCE1] font-bold text-sm sm:text-base font-[Outfit] transition-all"
          >
            <Layers size={16} className="text-[#B1FA63]" aria-hidden="true" />
            <span>Explore Free 3D CAD Tools</span>
          </a>
        </div>

        {/* Concise Technical Proof Bullets */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-6 text-xs sm:text-sm text-[#AAB4C4]">
          {[
            "LightBurn, xTool & Ruida ready",
            "AutoCAD R12 DXF + Hairline SVG",
            "True-Shape Sheet Nesting included",
          ].map((item) => (
            <span key={item} className="inline-flex items-center gap-1.5">
              <Check size={14} className="text-[#B1FA63] flex-shrink-0" aria-hidden="true" />
              <span>{item}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
