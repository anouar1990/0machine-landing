"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import AppLink from "./AppLink";
import { observeSectionView, trackEvent } from "../lib/analytics";

const CAD_QUICK_LINKS = [
  { label: "3D Birdhouse", href: "/tools/birdhouse-generator", id: "birdhouse" },
  { label: "3D Box", href: "/tools/box-generator", id: "box" },
  { label: "Living Hinge", href: "/tools/living-hinge", id: "living_hinge" },
  { label: "Power Matrix", href: "/tools/test-matrix", id: "test_matrix" },
];

export default function EcosystemBento() {
  const sectionRef = useRef(null);

  useEffect(() => {
    const cleanWorkshop = observeSectionView(sectionRef.current, "workshop_section_view", {
      section: "visual_ecosystem_bento",
    });
    return cleanWorkshop;
  }, []);

  return (
    <section
      id="workshop-os"
      ref={sectionRef}
      className="relative py-16 sm:py-24 bg-[#0B0D0C] border-b border-white/[0.08] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Crisp Minimal Header (Zero Blabla) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 sm:mb-12">
          <div>
            <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
              One Connected Ecosystem
            </span>
            <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.025em] leading-[1.08] mt-2">
              Everything Your Laser Shop Needs.
            </h2>
          </div>
          <p className="text-sm sm:text-base text-[#9AA5B6] max-w-md">
            Create cut files, pack sheets, and manage orders without jumping between five disconnected apps.
          </p>
        </div>

        {/* 2x2 Visual-First Nano Banana Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {/* CARD 1 (7 Cols): Parametric 3D CAD Studio */}
          <motion.article
            id="cad-tools"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 group rounded-3xl overflow-hidden border border-white/12 hover:border-[#B1FA63]/50 bg-[#121513] flex flex-col justify-between transition-colors shadow-2xl shadow-black/50"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0F0E]">
              <picture>
                <source
                  media="(max-width: 640px)"
                  srcSet="/assets/nanobanana/parametric-3d-cad-sm.webp"
                  type="image/webp"
                />
                <img
                  src="/assets/nanobanana/parametric-3d-cad.webp"
                  alt="Laser-cut 3mm Baltic birch 3D birdhouse and finger-joint box with glowing neon green parametric dimension nodes"
                  width={1120}
                  height={630}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700"
                />
              </picture>
              <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#0B0D0C]/85 backdrop-blur-md border border-[#B1FA63]/40 text-[11px] font-mono font-bold text-[#B1FA63]">
                PARAMETRIC 3D CAD
              </div>
            </div>

            <div className="p-5 sm:p-7 space-y-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-black font-[Outfit] text-[#FFFCE1]">
                  3D Press-Fit Generators
                </h3>
                <p className="text-sm text-[#9AA5B6] mt-1">
                  Enter your wood or acrylic thickness and export 1:1 kerf-compensated SVG &amp; DXF plans instantly.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {CAD_QUICK_LINKS.map((tool) => (
                  <Link
                    key={tool.id}
                    href={tool.href}
                    onClick={() =>
                      trackEvent("cad_generator_click", {
                        generator: tool.id,
                        destination: tool.href,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-full bg-white/[0.05] hover:bg-[#B1FA63] text-[#FFFCE1] hover:text-[#0E100F] border border-white/10 text-xs font-bold font-[Outfit] transition-colors"
                  >
                    <span>{tool.label}</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
          </motion.article>

          {/* CARD 2 (5 Cols): Smart Sheet Nesting */}
          <motion.article
            id="optimize-production"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45, delay: 0.06 }}
            className="lg:col-span-5 group rounded-3xl overflow-hidden border border-white/12 hover:border-[#FE7733]/55 bg-[#121513] flex flex-col justify-between transition-colors shadow-2xl shadow-black/50"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0F0E]">
              <picture>
                <source
                  media="(max-width: 640px)"
                  srcSet="/assets/nanobanana/smart-nesting-sheet-sm.webp"
                  type="image/webp"
                />
                <img
                  src="/assets/nanobanana/smart-nesting-sheet.webp"
                  alt="Top-down Baltic birch sheet tightly nested with laser-cut gears, mandala coasters, and box panels on a honeycomb bed"
                  width={1120}
                  height={630}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700"
                />
              </picture>
              <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#0B0D0C]/85 backdrop-blur-md border border-[#FE7733]/40 text-[11px] font-mono font-bold text-[#FFA266]">
                SMART SHEET NESTING
              </div>
            </div>

            <div className="p-5 sm:p-7 space-y-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-black font-[Outfit] text-[#FFFCE1]">
                  Waste Less Wood &amp; Acrylic
                </h3>
                <p className="text-sm text-[#9AA5B6] mt-1">
                  Pack parts tightly across your laser bed and see exact sheet count and per-unit material cost before cutting.
                </p>
              </div>

              <Link
                href="/tools/nesting"
                onClick={() =>
                  trackEvent("nesting_section_view", { action: "open_nesting_tool" })
                }
                className="inline-flex items-center gap-2 text-sm font-bold text-[#FE7733] hover:text-[#FFA266] font-[Outfit] min-h-[38px]"
              >
                <span>Open Sheet Nesting Estimator</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </motion.article>

          {/* CARD 3 (5 Cols): Commercial Design Vault */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-5 group rounded-3xl overflow-hidden border border-white/12 hover:border-[#B1FA63]/50 bg-[#121513] flex flex-col justify-between transition-colors shadow-2xl shadow-black/50"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0F0E]">
              <picture>
                <source
                  media="(max-width: 640px)"
                  srcSet="/assets/nanobanana/commercial-vault-flatlay-sm.webp"
                  type="image/webp"
                />
                <img
                  src="/assets/nanobanana/commercial-vault-flatlay.webp"
                  alt="Finished laser-cut wooden filigree lantern, 6-layer mountain wall art, geometric earrings, and wooden gear clock"
                  width={1200}
                  height={675}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700"
                />
              </picture>
              <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#0B0D0C]/85 backdrop-blur-md border border-white/15 text-[11px] font-mono font-bold text-[#FFFCE1]">
                SVG · DXF · RESALE READY
              </div>
            </div>

            <div className="p-5 sm:p-7 space-y-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-black font-[Outfit] text-[#FFFCE1]">
                  Ready-to-Cut Design Vault
                </h3>
                <p className="text-sm text-[#9AA5B6] mt-1">
                  Download categorized layered art, decor, boxes, and seasonal cut packs with physical resale rights on paid plans.
                </p>
              </div>

              <Link
                href="/designs"
                onClick={() =>
                  trackEvent("design_vault_click", {
                    action: "bento_explore_designs",
                    destination: "/designs",
                  })
                }
                className="inline-flex items-center gap-2 text-sm font-bold text-[#B1FA63] hover:text-[#C8FF8E] font-[Outfit] min-h-[38px]"
              >
                <span>Browse Design Categories</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </motion.article>

          {/* CARD 4 (7 Cols): Workshop Operating System */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45, delay: 0.06 }}
            className="lg:col-span-7 group rounded-3xl overflow-hidden border border-white/12 hover:border-[#FE7733]/55 bg-[#121513] flex flex-col justify-between transition-colors shadow-2xl shadow-black/50"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0F0E]">
              <picture>
                <source
                  media="(max-width: 640px)"
                  srcSet="/assets/nanobanana/workshop-os-bench-sm.webp"
                  type="image/webp"
                />
                <img
                  src="/assets/nanobanana/workshop-os-bench.webp"
                  alt="Modern laser maker workbench with stacked birch plywood sheets and dark-mode workshop management display"
                  width={1120}
                  height={630}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700"
                />
              </picture>
              <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#0B0D0C]/85 backdrop-blur-md border border-[#FE7733]/40 text-[11px] font-mono font-bold text-[#FFA266]">
                WORKSHOP OS
              </div>
            </div>

            <div className="p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="max-w-lg">
                <h3 className="text-xl sm:text-2xl font-black font-[Outfit] text-[#FFFCE1]">
                  Stock, Presets, Kanban &amp; Quotes
                </h3>
                <p className="text-sm text-[#9AA5B6] mt-1">
                  Track sheet inventory, save CO2/diode/fiber presets, time jobs, and send 1-click PDF or WhatsApp quotes.
                </p>
              </div>

              <AppLink
                queryParams={{ mode: "signup" }}
                trackSignupStart
                signupSource="bento_workshop_os"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-full bg-[#FE7733] hover:bg-[#FF8B4D] text-[#0E100F] font-bold text-xs sm:text-sm font-[Outfit] transition-colors flex-shrink-0"
              >
                <span>Start Free</span>
                <ArrowRight size={15} aria-hidden="true" />
              </AppLink>
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
