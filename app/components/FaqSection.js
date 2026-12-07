"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { trackEvent } from "../lib/analytics";
import { VERIFIED_FAQ_ITEMS } from "../content/faqItems";

export default function FaqSection() {
  const [openId, setOpenId] = useState(VERIFIED_FAQ_ITEMS[0].id);

  const handleToggle = (id) => {
    const isClosing = openId === id;
    setOpenId(isClosing ? null : id);
    trackEvent("faq_interaction", {
      question_id: id,
      action: isClosing ? "collapse" : "expand",
    });
  };

  return (
    <section
      id="faq"
      className="relative py-16 sm:py-24 bg-[#0E100F] border-b border-[#232520]"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#2C2E28] bg-[#141513] mb-4">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#B1FA63]">
              Frequently Asked Questions
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] leading-[1.1] tracking-[-0.025em] mb-3">
            Clear Answers Before You Start.
          </h2>
          <p className="text-sm sm:text-base text-[#94A0B2]">
            Verified details on plans, file compatibility, commercial usage, and workshop setup.
          </p>
        </div>

        <div className="divide-y divide-[#232520] rounded-2xl border border-[#262823] bg-[#121412] overflow-hidden">
          {VERIFIED_FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <h3>
                  <button
                    type="button"
                    onClick={() => handleToggle(item.id)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${item.id}`}
                    className="w-full text-left px-5 sm:px-6 py-4 sm:py-5 min-h-[56px] flex items-center justify-between gap-4 hover:bg-[#161816] transition-colors cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-bold font-[Outfit] text-[#FFFCE1]">
                      {item.question}
                    </span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className={`text-[#94A0B2] flex-shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#FE7733]" : ""
                      }`}
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={`faq-panel-${item.id}`}
                    className="px-5 sm:px-6 pb-5 text-xs sm:text-sm text-[#94A0B2] leading-relaxed"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
