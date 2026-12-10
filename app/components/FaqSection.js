"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { trackEvent } from "../lib/analytics";
import { VERIFIED_FAQ_ITEMS } from "../content/faqItems";

export default function FaqSection() {
  // Collapsed by default so the landing page stays clean and compact
  const [openId, setOpenId] = useState(null);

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
      className="relative py-14 sm:py-20 bg-[#0B0D0C] border-b border-white/[0.08] scroll-mt-20"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <h2 className="text-2xl sm:text-3xl font-black font-[Outfit] text-[#FFFCE1] tracking-tight text-center mb-8">
          Quick Questions
        </h2>

        <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#121513] overflow-hidden">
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
                    className="w-full text-left px-5 py-4 min-h-[52px] flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-bold font-[Outfit] text-[#FFFCE1]">
                      {item.question}
                    </span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className={`text-[#9AA5B6] flex-shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#FE7733]" : ""
                      }`}
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={`faq-panel-${item.id}`}
                    className="px-5 pb-4 text-xs sm:text-sm text-[#9AA5B6] leading-relaxed"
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
