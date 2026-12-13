"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ArrowRight } from "lucide-react";
import AppLink from "./AppLink";
import { observeSectionView } from "../lib/analytics";

export default function Pricing() {
  const sectionRef = useRef(null);
  const [cycle, setCycle] = useState("annual");

  useEffect(() => {
    return observeSectionView(sectionRef.current, "pricing_section_view", {
      section: "pricing",
    });
  }, []);

  const plans = [
    {
      id: "free",
      name: "Free Forever",
      tagline: "Try the tools free",
      price: "$0",
      originalPrice: null,
      period: "forever",
      billingNote: "No credit card required",
      features: [
        "3 Free Commercial Design Packs",
        "3D CAD Generators (Birdhouse, Box, Hinge)",
        "Job Cost Calculator & 1 Machine Profile",
        "Pay-As-You-Go AI Credit Packs Available",
      ],
      cta: "Start Free",
      recommended: false,
      badge: null,
    },
    {
      id: "starter",
      name: "Starter",
      tagline: "For growing workshops",
      price: cycle === "annual" ? "$6.58" : "$9",
      originalPrice: cycle === "annual" ? "$9" : null,
      period: "/month",
      billingNote: cycle === "annual" ? "Billed $79/yr" : "Billed monthly",
      features: [
        "Commercial Design Vault Downloads",
        "True-Shape Sheet Nesting (25 parts)",
        "Sheet Inventory & Laser Presets",
        "PDF Quotes & Client Invoices",
        "Pay-As-You-Go AI Credit Packs (from $10)",
      ],
      cta: "Choose Starter",
      recommended: false,
      badge: null,
    },
    {
      id: "pro",
      name: "Workshop Pro",
      tagline: "Complete AI, CAD & Workshop OS",
      price: cycle === "annual" ? "$12.42" : "$19",
      originalPrice: cycle === "annual" ? "$19" : null,
      period: "/month",
      billingNote: cycle === "annual" ? "Billed $149/yr" : "Billed monthly",
      features: [
        "Unlimited Commercial Design Vault",
        "Unlimited Multi-Sheet Nesting",
        "Kerf & Speed / Pierce Cost Math",
        "1-Click WhatsApp Quotes & Analytics",
        "Direct LightBurn, Ruida & xTool Export",
        "AI Vector Studio Access (Credit Packs Separate)",
      ],
      cta: "Get Workshop Pro",
      recommended: true,
      badge: "Recommended",
    },
  ];

  return (
    <section
      id="pricing"
      ref={sectionRef}
      className="relative py-16 sm:py-24 bg-[#0E0E11] border-b border-white/[0.08] overflow-hidden scroll-mt-20"
    >
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
            Simple Pricing
          </span>
          <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FAFAFA] tracking-[-0.025em] mt-1.5">
            Start Free. Scale Anytime.
          </h2>

          <div className="flex items-center justify-center mt-6">
            <div
              role="group"
              aria-label="Billing interval"
              className="inline-flex p-1 rounded-xl bg-[#131316] border border-white/[0.1] gap-1"
            >
              <button
                type="button"
                onClick={() => setCycle("monthly")}
                aria-pressed={cycle === "monthly"}
                className={`px-4 py-2 min-h-[38px] rounded-lg text-xs sm:text-sm font-bold font-[Outfit] transition-colors cursor-pointer ${
                  cycle === "monthly"
                    ? "bg-[#FAFAFA] text-[#09090B]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                }`}
              >
                Monthly
              </button>

              <button
                type="button"
                onClick={() => setCycle("annual")}
                aria-pressed={cycle === "annual"}
                className={`px-4 py-2 min-h-[38px] rounded-lg text-xs sm:text-sm font-bold font-[Outfit] transition-colors cursor-pointer flex items-center gap-1.5 ${
                  cycle === "annual"
                    ? "bg-[#FAFAFA] text-[#09090B]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                }`}
              >
                <span>Annual</span>
                <span
                  className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-md ${
                    cycle === "annual"
                      ? "bg-[#09090B] text-[#FE7733]"
                      : "bg-white/[0.08] text-[#FE7733]"
                  }`}
                >
                  Best Rate
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-2xl p-6 sm:p-7 border transition-colors ${
                plan.recommended
                  ? "bg-[#16161A] border-[#FE7733]"
                  : "bg-[#131316] border-white/[0.08]"
              }`}
            >
              {plan.badge && (
                <div className="absolute -top-3 right-6 bg-[#FE7733] text-[#09090B] text-[11px] font-mono font-bold px-3 py-0.5 rounded-md uppercase tracking-wider">
                  {plan.badge}
                </div>
              )}

              <div>
                <div className="mb-5">
                  <p className="text-xs font-mono text-[#71717A]">{plan.tagline}</p>
                  <h3 className="text-xl font-black text-[#FAFAFA] font-[Outfit] mt-1">
                    {plan.name}
                  </h3>
                </div>

                <div className="mb-6 pb-5 border-b border-white/[0.08]">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#FAFAFA] tracking-tight font-[Outfit]">
                      {plan.price}
                    </span>
                    {plan.originalPrice && (
                      <span className="text-base line-through text-[#71717A] font-medium">
                        {plan.originalPrice}
                      </span>
                    )}
                    <span className="text-xs text-[#A1A1AA]">{plan.period}</span>
                  </div>
                  <p className="text-xs font-mono text-[#A1A1AA] mt-1">
                    {plan.billingNote}
                  </p>
                </div>

                <ul className="space-y-2.5 mb-7">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-[#E4E4E7]"
                    >
                      <Check
                        size={16}
                        className="text-[#FAFAFA] flex-shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <AppLink
                queryParams={
                  plan.id === "free"
                    ? { mode: "signup" }
                    : { mode: "signup", plan: plan.id, cycle }
                }
                eventName="pricing_plan_click"
                eventMeta={{ plan: plan.id, billing_cycle: cycle }}
                trackSignupStart
                signupSource={`pricing_${plan.id}_${cycle}`}
                className={`w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm font-[Outfit] transition-colors ${
                  plan.recommended
                    ? "bg-[#FE7733] hover:bg-[#E56625] text-[#09090B]"
                    : "bg-white/[0.05] hover:bg-white/[0.1] text-[#FAFAFA] border border-white/[0.12]"
                }`}
              >
                <span>{plan.cta}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </AppLink>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
