"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, SlidersHorizontal, X } from "lucide-react";
import {
  OPEN_COOKIE_SETTINGS_EVENT,
  readCookieConsent,
  saveCookieConsent,
} from "../lib/cookie-consent";

const EXCLUDED_PREFIXES = ["/admin"];

function ConsentCheckbox({ checked, onChange, label, description }) {
  return (
    <label className="rounded-lg border border-white/[0.08] bg-[#1C1C1F] hover:border-white/[0.16] p-3 flex flex-col gap-1.5 cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[#EDEDED]">{label}</span>
        <span className="relative flex h-4 w-4 flex-shrink-0 items-center justify-center">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={`flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] peer-focus-visible:ring-2 peer-focus-visible:ring-[#FE7733]/40 ${
              checked
                ? "border-[#FE7733] bg-[#FE7733] text-[#111113]"
                : "border-white/[0.18] bg-[#141416] text-transparent"
            }`}
          >
            <Check size={12} strokeWidth={2.5} />
          </span>
        </span>
      </div>
      <p className="text-[12px] text-[#85858B] leading-[1.45]">{description}</p>
    </label>
  );
}

export default function CookieConsentBanner() {
  const pathname = usePathname() || "";
  const [visible, setVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(true);

  const isExcludedRoute = EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  useEffect(() => {
    if (isExcludedRoute) return undefined;
    if (typeof document !== "undefined" && document.documentElement.dataset.embed === "true") {
      return undefined;
    }

    const existing = readCookieConsent();
    if (!existing) {
      const timer = window.setTimeout(() => {
        setVisible(true);
      }, 450);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isExcludedRoute]);

  useEffect(() => {
    if (isExcludedRoute) return undefined;
    const handleOpen = () => {
      const existing = readCookieConsent();
      setAnalytics(existing ? Boolean(existing.analytics) : true);
      setMarketing(existing ? Boolean(existing.marketing) : true);
      setShowDetails(true);
      setVisible(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpen);
  }, [isExcludedRoute]);

  if (isExcludedRoute || !visible) return null;

  const hasSavedChoice = Boolean(readCookieConsent());

  const handleAcceptAll = () => {
    saveCookieConsent({ analytics: true, marketing: true });
    setAnalytics(true);
    setMarketing(true);
    setShowDetails(false);
    setVisible(false);
  };

  const handleRejectNonEssential = () => {
    saveCookieConsent({ analytics: false, marketing: false });
    setAnalytics(false);
    setMarketing(false);
    setShowDetails(false);
    setVisible(false);
  };

  const handleSaveCustom = () => {
    saveCookieConsent({ analytics, marketing });
    setShowDetails(false);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookies and privacy preferences"
      className="fixed inset-x-0 bottom-0 z-[90] p-4 pointer-events-none"
    >
      <div className="mx-auto max-w-4xl pointer-events-auto rounded-2xl border border-white/[0.08] bg-[#141416] shadow-[0_12px_36px_rgba(0,0,0,0.45)] p-4 sm:p-5 text-[#EDEDED]">
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[14px] font-medium font-[Outfit] text-[#EDEDED]">
                Cookies &amp; privacy
              </h2>
              <p className="text-[13px] leading-[1.5] text-[#A1A1A6]">
                Essential cookies keep 0Machine working. With your permission, analytics and marketing cookies help us improve CAD tools and measure ads. Under GDPR you can change this anytime.{" "}
                <Link
                  href="/privacy"
                  className="underline text-[#EDEDED] hover:text-[#FE7733] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  Privacy policy
                </Link>
              </p>
            </div>
            {hasSavedChoice && (
              <button
                type="button"
                onClick={() => setVisible(false)}
                aria-label="Close cookie preferences"
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-[#85858B] hover:text-[#EDEDED] hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/40 cursor-pointer transition-[color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            )}
          </div>

          {showDetails && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
              <div className="rounded-lg border border-white/[0.08] bg-[#1C1C1F] p-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#EDEDED]">Strictly necessary</span>
                  <span className="text-[12px] font-mono text-[#85858B]">Required</span>
                </div>
                <p className="text-[12px] text-[#85858B] leading-[1.45]">
                  Authentication, language, security, and saving this preference.
                </p>
              </div>

              <ConsentCheckbox
                checked={analytics}
                onChange={setAnalytics}
                label="Analytics"
                description="Google Analytics 4 usage stats to improve CAD and nesting tools."
              />

              <ConsentCheckbox
                checked={marketing}
                onChange={setMarketing}
                label="Marketing"
                description="Meta, TikTok, Pinterest, and Snapchat pixels for ad measurement."
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {showDetails ? (
              <button
                type="button"
                onClick={handleSaveCustom}
                className="h-9 px-4 rounded-lg border border-white/[0.1] bg-[#1C1C1F] hover:bg-[#27272A] active:scale-[0.98] text-[13px] font-medium text-[#EDEDED] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/40 cursor-pointer transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                Save preferences
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowDetails(true)}
                className="h-9 px-3 rounded-lg border border-white/[0.08] bg-transparent hover:bg-white/[0.06] active:scale-[0.98] text-[13px] font-medium text-[#A1A1A6] hover:text-[#EDEDED] inline-flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/40 cursor-pointer transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <SlidersHorizontal size={16} strokeWidth={1.5} className="text-[#85858B]" />
                Customize
              </button>
            )}

            <button
              type="button"
              onClick={handleRejectNonEssential}
              className="h-9 px-4 rounded-lg border border-white/[0.1] bg-[#1C1C1F] hover:bg-[#27272A] active:scale-[0.98] text-[13px] font-medium text-[#EDEDED] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/40 cursor-pointer transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              Reject non-essential
            </button>

            <button
              type="button"
              onClick={handleAcceptAll}
              className="h-9 px-4 rounded-lg border border-[#FE7733] bg-[#FE7733] hover:bg-[#ff8547] active:scale-[0.98] text-[13px] font-semibold text-[#111113] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 cursor-pointer transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              Accept all
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
