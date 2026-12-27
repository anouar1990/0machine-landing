"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X, ArrowRight, LayoutGrid, LogOut } from "lucide-react";
import AppLink from "./AppLink";
import AnimatedLogo from "./AnimatedLogo";
import AccountDropdown, { useNavbarAuthState } from "./AccountDropdown";
import {
  PRODUCTION_WORKSPACE_URL,
  buildWorkspaceDestinationUrl,
  resolveWorkspaceBaseUrl,
} from "../lib/workspace-url";
import { buildAppAttributionUrl } from "../lib/analytics";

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
  const [workspaceBase, setWorkspaceBase] = useState(
    process.env.NEXT_PUBLIC_WORKSPACE_URL || PRODUCTION_WORKSPACE_URL
  );
  const { user, isAuthenticated, planInfo, credits, signingOut, signOut } =
    useNavbarAuthState();

  useEffect(() => {
    try {
      const resolved = resolveWorkspaceBaseUrl();
      if (resolved) setWorkspaceBase(resolved);
    } catch {
      // Keep SSR default if misconfigured
    }
  }, []);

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

  const [attributedWorkspaceHref, setAttributedWorkspaceHref] = useState(null);

  const rawWorkspaceHref = isAuthenticated
    ? buildWorkspaceDestinationUrl("dashboard", { baseUrl: workspaceBase })
    : buildWorkspaceDestinationUrl("dashboard", {
        baseUrl: workspaceBase,
        mode: "signin",
      });

  useEffect(() => {
    try {
      setAttributedWorkspaceHref(buildAppAttributionUrl(rawWorkspaceHref));
    } catch {
      setAttributedWorkspaceHref(rawWorkspaceHref);
    }
  }, [rawWorkspaceHref]);

  const workspaceHref = attributedWorkspaceHref || rawWorkspaceHref;

  return (
    <>
      <header
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        className={`fixed top-0 left-0 right-0 z-50 transition-[background-color,border-color] duration-300 ${
          scrolled || mobileOpen
            ? "bg-[#09090B]/92 backdrop-blur-xl border-b border-white/[0.08]"
            : "bg-transparent"
        }`}
      >
        <nav
          aria-label="Primary"
          className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-3 sm:gap-4"
        >
          {/* Left: Logo + Workspace Entry */}
          <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0">
            <Link href="/" className="flex items-center flex-shrink-0" aria-label="0Machine Home">
              <AnimatedLogo size="md" playOnMount />
            </Link>

            <span
              aria-hidden="true"
              className="hidden sm:block h-5 w-px bg-white/[0.10]"
            />

            <a
              href={workspaceHref}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 min-h-[36px] rounded-xl border border-white/[0.10] bg-[#131316]/85 hover:bg-[#18181D] hover:border-[#FE7733]/40 text-xs sm:text-sm font-medium text-[#FAFAFA] transition-colors flex-shrink-0"
            >
              <LayoutGrid size={14} className="text-[#FE7733]" aria-hidden="true" />
              <span>Workspace</span>
              {isAuthenticated && (
                <span
                  aria-label="Signed in"
                  className="w-1.5 h-1.5 rounded-full bg-[#B1FA63]"
                />
              )}
            </a>
          </div>

          {/* Center: Existing Website Navigation */}
          <div className="hidden lg:flex items-center gap-5 xl:gap-8">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors py-1 whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </div>

          {/* Right: Desktop Auth Controls / Avatar Dropdown */}
          <div className="hidden lg:flex items-center gap-3 flex-shrink-0">
            {/* Language switcher temporarily hidden until baseline landing copy is localized (LanguageContext preserved) */}
            {isAuthenticated ? (
              <AccountDropdown
                user={user}
                planInfo={planInfo}
                credits={credits}
                signingOut={signingOut}
                onSignOut={signOut}
              />
            ) : (
              <>
                <AppLink
                  queryParams={{ mode: "signin" }}
                  eventName="signin_click"
                  eventMeta={{ source: "navbar_signin" }}
                  className="text-sm font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors px-3 py-2 min-h-[40px] inline-flex items-center whitespace-nowrap"
                >
                  Sign In
                </AppLink>

                <AppLink
                  queryParams={{ mode: "signup" }}
                  trackSignupStart
                  signupSource="navbar_start_free"
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold text-[#09090B] bg-[#FE7733] hover:bg-[#E56625] transition-colors font-[Outfit] whitespace-nowrap"
                >
                  <span>Start Free</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </AppLink>
              </>
            )}
          </div>

          {/* Right: Mobile Controls */}
          <div className="flex lg:hidden items-center gap-2 flex-shrink-0">
            {isAuthenticated ? (
              <AccountDropdown
                user={user}
                planInfo={planInfo}
                credits={credits}
                signingOut={signingOut}
                onSignOut={signOut}
                compact
              />
            ) : (
              <AppLink
                queryParams={{ mode: "signup" }}
                trackSignupStart
                signupSource="navbar_mobile_header"
                className="inline-flex items-center justify-center px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold text-[#09090B] bg-[#FE7733] hover:bg-[#E56625] transition-colors font-[Outfit] whitespace-nowrap"
              >
                Start Free
              </AppLink>
            )}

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
        <div className="fixed inset-0 z-40 bg-[#0B0D0C] pt-20 px-5 pb-8 lg:hidden flex flex-col justify-between overflow-y-auto">
          <div>
            <a
              href={workspaceHref}
              onClick={() => setMobileOpen(false)}
              className="mb-4 w-full px-4 py-3.5 rounded-2xl border border-[#FE7733]/30 bg-[#131316] flex items-center justify-between text-white font-bold font-[Outfit]"
            >
              <span className="flex items-center gap-2.5">
                <LayoutGrid size={18} className="text-[#FE7733]" aria-hidden="true" />
                <span>Open Workspace</span>
                {isAuthenticated && (
                  <span
                    aria-label="Signed in"
                    className="w-2 h-2 rounded-full bg-[#B1FA63]"
                  />
                )}
              </span>
              <ArrowRight size={16} className="text-[#FE7733]" />
            </a>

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
          </div>

          <div className="pt-6 space-y-4 border-t border-white/10 mt-6">
            {isAuthenticated ? (
              <div className="grid grid-cols-1 gap-2.5 pt-2">
                <a
                  href={buildWorkspaceDestinationUrl("account", { baseUrl: workspaceBase })}
                  onClick={() => setMobileOpen(false)}
                  className="w-full min-h-[46px] inline-flex items-center justify-center rounded-xl border border-white/12 bg-[#131316] text-white font-semibold text-sm font-[Outfit]"
                >
                  My Account &amp; Settings
                </a>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={async () => {
                    setMobileOpen(false);
                    await signOut();
                  }}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 text-[#F87171] font-semibold text-sm font-[Outfit] cursor-pointer disabled:opacity-60"
                >
                  <LogOut size={15} aria-hidden="true" />
                  <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              </div>
            ) : (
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
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FE7733] text-[#09090B] font-bold text-sm font-[Outfit]"
                >
                  <span>Start Free</span>
                  <ArrowRight size={15} />
                </AppLink>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
