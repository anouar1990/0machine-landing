"use client";
import Link from "next/link";
import AppLink from "./AppLink";
import AnimatedLogo from "./AnimatedLogo";
import { openCookieSettings } from "../lib/cookie-consent";

export default function Footer() {
  const productLinks = [
    { label: "Features", href: "/#workshop-os" },
    { label: "Live AI Studio", href: "/#laser-ai" },
    { label: "Designs Vault", href: "/designs" },
    { label: "Pricing", href: "/#pricing" },
    { label: "FAQ", href: "/#faq" },
    { label: "Blog & Guides", href: "/blog" },
  ];

  const toolLinks = [
    { label: "All Free CAD Tools", href: "/tools" },
    { label: "Halftone Generator", href: "/tools/halftone-generator" },
    { label: "Depth Map & 3D Relief", href: "/tools/depth-map" },
    { label: "Jigsaw Puzzle Maker", href: "/tools/puzzle-maker" },
    { label: "Family Crossword Generator", href: "/tools/family-crossword" },
    { label: "3D Birdhouse Generator", href: "/tools/birdhouse-generator" },
    { label: "3D Finger-Joint Box Generator", href: "/tools/box-generator" },
    { label: "Living Hinge Generator", href: "/tools/living-hinge" },
    { label: "Sheet Nesting Estimator", href: "/tools/nesting" },
    { label: "Job Cost Calculator", href: "/calculator" },
  ];

  const legalLinks = [
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
    { label: "Refund Policy", href: "/refund" },
  ];

  return (
    <footer className="relative border-t border-white/[0.08] bg-[#070709] text-[#A1A1AA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-9 pb-10 border-b border-white/[0.06]">
          <div className="lg:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center" aria-label="0Machine Home">
              <AnimatedLogo size="sm" playOnMount={false} />
            </Link>
            <p className="text-sm text-[#9AA5B6] leading-relaxed max-w-sm">
              AI vector generation, 3D press-fit CAD, sheet nesting, and workshop management in one workspace for laser and CNC makers.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <AppLink
                queryParams={{ mode: "signup" }}
                trackSignupStart
                signupSource="footer_start_free"
                className="inline-flex items-center justify-center px-4 py-2 min-h-[38px] rounded-xl bg-[#FE7733] hover:bg-[#E56625] text-[#09090B] text-xs font-bold font-[Outfit] transition-colors"
              >
                Start Free
              </AppLink>
              <a
                href="mailto:support@0machine.com"
                className="text-xs font-mono text-[#9AA5B6] hover:text-white transition-colors"
              >
                support@0machine.com
              </a>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-white mb-3.5">
              Product
            </h3>
            <ul className="space-y-2">
              {productLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-[#9AA5B6] hover:text-white transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-white mb-3.5">
              Free Laser Tools
            </h3>
            <ul className="space-y-2">
              {toolLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-[#9AA5B6] hover:text-white transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-white mb-3.5">
              Company
            </h3>
            <ul className="space-y-2">
              <li>
                <AppLink
                  queryParams={{ mode: "signin" }}
                  eventName="signin_click"
                  eventMeta={{ source: "footer_signin" }}
                  className="text-sm text-[#9AA5B6] hover:text-white transition-colors"
                >
                  Sign In
                </AppLink>
              </li>
              {legalLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-[#9AA5B6] hover:text-white transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={openCookieSettings}
                  className="text-sm text-[#9AA5B6] hover:text-white transition-colors cursor-pointer"
                >
                  Cookie Settings
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#8B95A8]">
          <p>&copy; {new Date().getFullYear()} 0Machine. Built for laser and CNC makers.</p>
          <p className="font-mono">Secure billing via Stripe · Cancel anytime</p>
        </div>
      </div>
    </footer>
  );
}
