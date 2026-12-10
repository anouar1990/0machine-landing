"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X, ArrowRight } from "lucide-react";
import AppLink from "./AppLink";

const NAV_LINKS = [
  { label: "Features", href: "/#workshop-os" },
  { label: "Live AI", href: "/#laser-ai" },
  { label: "3D CAD Tools", href: "/tools" },
  { label: "Designs", href: "/designs" },
  { label: "Pricing", href: "/#pricing" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled || mobileOpen
            ? "bg-[#0B0D0C]/90 backdrop-blur-xl border-b border-white/10 shadow-lg shadow-black/40"
            : "bg-transparent"
        }`}
      >
        <nav
          aria-label="Primary"
          className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4"
        >
          <Link href="/" className="flex items-center flex-shrink-0">
            <img
              src="/logo.webp"
              alt="0Machine — Laser Workshop Operating System"
              width={152}
              height={38}
              className="h-8 sm:h-9 w-auto object-contain"
            />
          </Link>

          <div className="hidden lg:flex items-center gap-8">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm font-medium text-[#A3AEBF] hover:text-white transition-colors py-1"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            {/* Language switcher temporarily hidden until baseline landing copy is localized (LanguageContext preserved) */}
            <AppLink
              queryParams={{ mode: "signin" }}
              eventName="signin_click"
              eventMeta={{ source: "navbar_signin" }}
              className="text-sm font-medium text-[#A3AEBF] hover:text-white transition-colors px-3 py-2 min-h-[40px] inline-flex items-center"
            >
              Sign In
            </AppLink>

            <AppLink
              queryParams={{ mode: "signup" }}
              trackSignupStart
              signupSource="navbar_start_free"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-full text-xs sm:text-sm font-bold text-[#0E100F] bg-[#FE7733] hover:bg-[#FF8B4D] shadow-[0_0_24px_rgba(254,119,51,0.35)] transition-all font-[Outfit]"
            >
              <span>Start Free</span>
              <ArrowRight size={14} aria-hidden="true" />
            </AppLink>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <AppLink
              queryParams={{ mode: "signup" }}
              trackSignupStart
              signupSource="navbar_mobile_header"
              className="inline-flex items-center justify-center px-3.5 py-2 min-h-[40px] rounded-full text-xs font-bold text-[#0E100F] bg-[#FE7733] hover:bg-[#FF8B4D] shadow-[0_0_16px_rgba(254,119,51,0.3)] transition-all font-[Outfit]"
            >
              Start Free
            </AppLink>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen}
              className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-white/10 bg-[#141615] text-white cursor-pointer"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-[#0B0D0C] pt-20 px-5 pb-8 md:hidden flex flex-col justify-between overflow-y-auto">
          <div className="flex flex-col divide-y divide-white/10">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="py-4 text-lg font-bold text-white hover:text-[#FE7733] transition-colors font-[Outfit] flex items-center justify-between"
              >
                <span>{link.label}</span>
                <ArrowRight size={16} className="text-[#8B95A8]" />
              </a>
            ))}
          </div>

          <div className="pt-6 space-y-4 border-t border-white/10 mt-6">
            <div className="grid grid-cols-1 gap-2.5 pt-2">
              <AppLink
                queryParams={{ mode: "signin" }}
                eventName="signin_click"
                eventMeta={{ source: "navbar_mobile_signin" }}
                onClick={() => setMobileOpen(false)}
                className="w-full min-h-[46px] inline-flex items-center justify-center rounded-full border border-white/15 bg-[#141615] text-white font-bold text-sm font-[Outfit]"
              >
                Sign In
              </AppLink>
              <AppLink
                queryParams={{ mode: "signup" }}
                trackSignupStart
                signupSource="navbar_mobile_start_free"
                onClick={() => setMobileOpen(false)}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#FE7733] text-[#0E100F] font-bold text-sm font-[Outfit]"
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
