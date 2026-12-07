"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Menu, X, ChevronDown, ArrowRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import AppLink from "./AppLink";

const NAV_LINKS = [
  { label: "Product", href: "/#workshop-os" },
  { label: "Features", href: "/#create-generate" },
  { label: "Workflow", href: "/#workflow" },
  { label: "3D CAD Tools", href: "/tools" },
  { label: "Pricing", href: "/#pricing" },
  { label: "FAQ", href: "/#faq" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const { language, setLanguage } = useLanguage();
  const langRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-200 ${
          scrolled || mobileOpen
            ? "bg-[#0E100F]/95 backdrop-blur-md border-b border-[#262823]"
            : "bg-[#0E100F]/75 backdrop-blur-sm border-b border-transparent"
        }`}
      >
        <nav
          aria-label="Primary"
          className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4"
        >
          {/* Brand Logo */}
          <Link href="/" className="flex items-center flex-shrink-0">
            <img
              src="/logo.webp"
              alt="0Machine — Laser Workshop Operating System"
              width={152}
              height={38}
              className="h-8 sm:h-9 w-auto object-contain"
            />
          </Link>

          {/* Compact Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm font-medium text-[#94A0B2] hover:text-[#FFFCE1] transition-colors py-1"
              >
                {link.label}
              </a>
            ))}
          </div>

          {/* Desktop Right Actions */}
          <div className="hidden md:flex items-center gap-3">
            {/* Language Switcher */}
            <div ref={langRef} className="relative">
              <button
                type="button"
                onClick={() => setLangOpen(!langOpen)}
                aria-label={`${language ? language.toUpperCase() : "EN"} — Select language`}
                aria-expanded={langOpen}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-mono font-semibold text-[#94A0B2] hover:text-[#FFFCE1] border border-[#2C2E28] bg-[#141513] transition-colors cursor-pointer"
              >
                <span>{language ? language.toUpperCase() : "EN"}</span>
                <ChevronDown
                  size={13}
                  className={`transition-transform ${langOpen ? "rotate-180" : ""}`}
                />
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-2 w-32 rounded-xl border border-[#2C2E28] bg-[#141513] shadow-xl p-1 z-50">
                  {[
                    { code: "en", label: "English" },
                    { code: "fr", label: "Français" },
                    { code: "es", label: "Español" },
                  ].map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        setLanguage(lang.code);
                        setLangOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                        language === lang.code
                          ? "bg-[#FE7733] text-[#0E100F] font-bold"
                          : "text-[#94A0B2] hover:text-[#FFFCE1] hover:bg-[#1C1E1A]"
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <AppLink
              signupSource="navbar_signin"
              eventName="signup_started"
              eventMeta={{ source: "navbar_signin" }}
              className="text-sm font-medium text-[#94A0B2] hover:text-[#FFFCE1] transition-colors px-3 py-2 min-h-[40px] inline-flex items-center"
            >
              Sign In
            </AppLink>

            <AppLink
              trackSignupStart
              signupSource="navbar_start_free"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-bold text-[#0E100F] bg-[#FE7733] hover:bg-[#FF8A47] transition-colors font-[Outfit]"
            >
              <span>Start Free</span>
              <ArrowRight size={14} aria-hidden="true" />
            </AppLink>
          </div>

          {/* Mobile Compact Controls */}
          <div className="flex md:hidden items-center gap-2">
            <AppLink
              trackSignupStart
              signupSource="navbar_mobile_header"
              className="inline-flex items-center justify-center px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-bold text-[#0E100F] bg-[#FE7733] hover:bg-[#FF8A47] transition-colors font-[Outfit]"
            >
              Start Free
            </AppLink>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen}
              className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[#2C2E28] bg-[#141513] text-[#FFFCE1] cursor-pointer"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-[#0E100F] pt-20 px-5 pb-8 md:hidden flex flex-col justify-between overflow-y-auto">
          <div className="flex flex-col divide-y divide-[#232520]">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="py-3.5 text-lg font-bold text-[#FFFCE1] hover:text-[#FE7733] transition-colors font-[Outfit] flex items-center justify-between"
              >
                <span>{link.label}</span>
                <ArrowRight size={16} className="text-[#647084]" />
              </a>
            ))}
          </div>

          <div className="pt-6 space-y-4 border-t border-[#232520] mt-6">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#8B95A8] mb-2">
                Language
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { code: "en", label: "EN" },
                  { code: "fr", label: "FR" },
                  { code: "es", label: "ES" },
                ].map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      setLanguage(lang.code);
                      setMobileOpen(false);
                    }}
                    className={`min-h-[42px] rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      language === lang.code
                        ? "bg-[#FE7733] border-[#FE7733] text-[#0E100F]"
                        : "bg-[#141513] border-[#2C2E28] text-[#94A0B2]"
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-2">
              <AppLink
                signupSource="navbar_mobile_signin"
                eventName="signup_started"
                eventMeta={{ source: "navbar_mobile_signin" }}
                onClick={() => setMobileOpen(false)}
                className="w-full min-h-[46px] inline-flex items-center justify-center rounded-lg border border-[#2C2E28] bg-[#141513] text-[#FFFCE1] font-bold text-sm font-[Outfit]"
              >
                Sign In
              </AppLink>
              <AppLink
                trackSignupStart
                signupSource="navbar_mobile_start_free"
                onClick={() => setMobileOpen(false)}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] font-bold text-sm font-[Outfit]"
              >
                <span>Start Free</span>
                <ArrowRight size={15} />
              </AppLink>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
