"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ArrowRight } from "lucide-react";
import AppLink from "./AppLink";
import { observeSectionView } from "../lib/analytics";

export default function Pricing() {
  const sectionRef = useRef(null);
  const [cycle, setCycle] = useState("annual"); // "monthly" | "annual"

  useEffect(() => {
    return observeSectionView(sectionRef.current, "pricing_section_view", {
      section: "pricing",
    });
  }, []);

  const plans = [
    {
      id: "free",
      name: "Free Forever",
      roleLabel: "Start using the ecosystem",
      price: "$0",
      originalPrice: null,
      period: "forever",
      billingNote: "Free forever · No credit card required",
      description:
        "Explore core calculators, standalone 3D CAD generators, and trial AI vector generation.",
      features: [
        "5 LaserAI Vector Generations (Trial)",
        "3 Free Commercial Design Packs",
        "Parametric 3D CAD Generators (Birdhouse, Box, Hinge)",
        "Basic Job Cost Calculator",
        "1 Machine Profile & PDF Quotes",
      ],
      cta: "Start Free",
      recommended: false,
      badge: null,
    },
    {
      id: "starter",
      name: "Starter",
      roleLabel: "Organize and manage a growing workshop",
      price: cycle === "annual" ? "$7.90" : "$9",
      originalPrice: cycle === "annual" ? "$9" : null,
      period: "/month",
      billingNote:
        cycle === "annual"
          ? "Billed annually at $79/yr"
          : "Billed monthly at $9/mo",
      description:
        "Full daily workshop organization with sheet inventory, laser presets, projects, and client invoicing.",
      features: [
        "50 LaserAI Vector Generations / mo",
        "50 Commercial Design Packs / mo",
        "True-Shape Sheet Nesting (Up to 25 parts)",
        "Unlimited Projects & Machine Profiles",
        "Material Inventory & Laser Presets",
        "PDF Quotes & Client Invoices",
      ],
      cta: "Start Free",
      recommended: false,
      badge: null,
    },
    {
      id: "pro",
      name: "Workshop Pro",
      roleLabel: "Full creation, AI, nesting & production OS",
      price: cycle === "annual" ? "$14.90" : "$19",
      originalPrice: cycle === "annual" ? "$19" : null,
      period: "/month",
      billingNote:
        cycle === "annual"
          ? "Billed annually at $149/yr"
          : "Billed monthly at $19/mo",
      description:
        "Everything in Starter plus high-volume AI vectors, unlimited multi-sheet nesting, and full Design Vault access.",
      features: [
        "300 LaserAI Vector Generations / mo",
        "Unlimited Commercial Design Vault Access",
        "Unlimited Multi-Sheet True-Shape Nesting",
        "Kerf Compensation & Speed / Pierce Cost Math",
        "1-Click WhatsApp Client Quote Sharing & CSV Export",
        "Direct LightBurn, Ruida & xTool SVG / DXF Export",
        "Workshop Analytics & Priority AI Pipeline",
      ],
      cta: "Start Free",
      recommended: true,
      badge: "Recommended",
    },
  ];

  return (
    <section
      id="pricing"
      ref={sectionRef}
      className="relative py-16 sm:py-24 bg-[#0B0C0B] border-b border-[#232520]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#2C2E28] bg-[#141513] mb-4">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
              Transparent Plans
            </span>
          </div>

          <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black font-[Outfit] text-[#FFFCE1] leading-[1.1] tracking-[-0.025em] mb-3">
            Start Free. Upgrade as Your Workshop Grows.
          </h2>
          <p className="text-sm sm:text-base text-[#94A0B2] leading-relaxed">
            Begin on Free Forever with no credit card required, then unlock higher monthly capacities or full Workshop Pro production tools anytime inside your account.
          </p>

          {/* Monthly vs Annual Billing Toggle */}
          <div className="flex items-center justify-center mt-7">
            <div
              role="group"
              aria-label="Billing interval"
              className="inline-flex p-1 rounded-xl bg-[#141513] border border-[#2C2E28] gap-1"
            >
              <button
                type="button"
                onClick={() => setCycle("monthly")}
                aria-pressed={cycle === "monthly"}
                className={`px-4 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-bold font-[Outfit] transition-colors cursor-pointer ${
                  cycle === "monthly"
                    ? "bg-[#B1FA63] text-[#0E100F]"
                    : "text-[#94A0B2] hover:text-[#FFFCE1]"
                }`}
              >
                Monthly Billing
              </button>

              <button
                type="button"
                onClick={() => setCycle("annual")}
                aria-pressed={cycle === "annual"}
                className={`px-4 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-bold font-[Outfit] transition-colors cursor-pointer flex items-center gap-2 ${
                  cycle === "annual"
                    ? "bg-[#B1FA63] text-[#0E100F]"
                    : "text-[#94A0B2] hover:text-[#FFFCE1]"
                }`}
              >
                <span>Annual Billing</span>
                <span
                  className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded ${
                    cycle === "annual"
                      ? "bg-[#0E100F] text-[#B1FA63]"
                      : "bg-[#1D201B] text-[#B1FA63]"
                  }`}
                >
                  Annual Rate
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* 3 Plan Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-6xl mx-auto items-stretch">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-2xl p-6 sm:p-7 border ${
                plan.recommended
                  ? "bg-[#151814] border-2 border-[#FE7733] shadow-2xl shadow-black/50"
                  : "bg-[#131513] border-[#262823]"
              }`}
            >
              {plan.badge && (
                <div className="absolute -top-3 left-6 bg-[#FE7733] text-[#0E100F] text-[11px] font-mono font-bold px-3 py-0.5 rounded-md uppercase tracking-wider">
                  {plan.badge}
                </div>
              )}

              <div>
                {/* Tier Name & Role */}
                <div className="mb-5">
                  <p className="text-xs font-mono text-[#B1FA63] mb-1">
                    {plan.roleLabel}
                  </p>
                  <h3 className="text-xl sm:text-2xl font-black text-[#FFFCE1] font-[Outfit] mb-2">
                    {plan.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#94A0B2] leading-relaxed">
                    {plan.description}
                  </p>
                </div>

                {/* Price */}
                <div className="mb-6 pb-5 border-b border-[#232520]">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#FFFCE1] tracking-tight font-[Outfit]">
                      {plan.price}
                    </span>
                    {plan.originalPrice && (
                      <span className="text-base line-through text-[#8B95A8] font-medium">
                        {plan.originalPrice}
                      </span>
                    )}
                    <span className="text-xs sm:text-sm text-[#8B95A8]">
                      {plan.period}
                    </span>
                  </div>
                  <p
                    className={`text-xs font-mono mt-1.5 ${
                      plan.recommended ? "text-[#FFA266]" : "text-[#8B95A8]"
                    }`}
                  >
                    {plan.billingNote}
                  </p>
                </div>

                {/* Entitlements */}
                <ul className="space-y-3 mb-7">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-[#E2E7F0]"
                    >
                      <Check
                        size={16}
                        className="text-[#B1FA63] flex-shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <AppLink
                  eventName="pricing_plan_click"
                  eventMeta={{ plan: plan.id, billing_cycle: cycle }}
                  trackSignupStart
                  signupSource={`pricing_${plan.id}_${cycle}`}
                  className={`w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm font-[Outfit] transition-colors ${
                    plan.recommended
                      ? "bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F]"
                      : "bg-[#181A17] hover:bg-[#20231F] text-[#FFFCE1] border border-[#2E302A]"
                  }`}
                >
                  <span>{plan.cta}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </AppLink>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
