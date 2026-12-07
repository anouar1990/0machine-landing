"use client";
import Link from "next/link";
import AppLink from "./AppLink";

export default function Footer() {
  const productLinks = [
    { label: "Workshop OS", href: "/#workshop-os" },
    { label: "Create & Generate", href: "/#create-generate" },
    { label: "Optimize Production", href: "/#optimize-production" },
    { label: "Connected Workflow", href: "/#workflow" },
    { label: "Pricing", href: "/#pricing" },
    { label: "FAQ", href: "/#faq" },
  ];

  const toolLinks = [
    { label: "All Free CAD Tools", href: "/tools" },
    { label: "3D Birdhouse Generator", href: "/tools/birdhouse-generator" },
    { label: "3D Finger-Joint Box Generator", href: "/tools/box-generator" },
    { label: "Living Hinge Generator", href: "/tools/living-hinge" },
    { label: "Sheet Nesting Estimator", href: "/tools/nesting" },
    { label: "Job Cost Calculator", href: "/calculator" },
    { label: "Commercial Designs Vault", href: "/designs" },
  ];

  const legalLinks = [
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
  ];

  return (
    <footer className="relative border-t border-[#232520] bg-[#0B0C0B] text-[#8B95A8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-[#1E201C]">
          {/* Brand Summary */}
          <div className="lg:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center">
              <img
                src="/logo.webp"
                alt="0Machine Logo"
                width={152}
                height={38}
                loading="lazy"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <p className="text-sm text-[#94A0B2] leading-relaxed max-w-sm">
              Your entire laser workshop in one operating system. Manage orders, materials, costing, AI vector design, parametric 3D CAD, and nesting from one connected workspace.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <AppLink
                trackSignupStart
                signupSource="footer_start_free"
                className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded-lg bg-[#FE7733] hover:bg-[#FF8A47] text-[#0E100F] text-xs font-bold font-[Outfit] transition-colors"
              >
                Start Free
              </AppLink>
              <a
                href="mailto:support@0machine.com"
                className="text-xs font-mono text-[#94A0B2] hover:text-[#FFFCE1] transition-colors"
              >
                support@0machine.com
              </a>
            </div>
          </div>

          {/* Product Navigation */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#FFFCE1] mb-4">
              Ecosystem
            </h3>
            <ul className="space-y-2.5">
              {productLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-[#8B95A8] hover:text-[#FFFCE1] transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Integrated Tools */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#FFFCE1] mb-4">
              CAD &amp; Production Tools
            </h3>
            <ul className="space-y-2.5">
              {toolLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-[#8B95A8] hover:text-[#FFFCE1] transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal & Account */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#FFFCE1] mb-4">
              Company &amp; Legal
            </h3>
            <ul className="space-y-2.5">
              <li>
                <AppLink
                  signupSource="footer_signin"
                  eventName="signup_started"
                  eventMeta={{ source: "footer_signin" }}
                  className="text-sm text-[#8B95A8] hover:text-[#FFFCE1] transition-colors"
                >
                  Sign In
                </AppLink>
              </li>
              {legalLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-[#8B95A8] hover:text-[#FFFCE1] transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#8B95A8]">
          <p>&copy; {new Date().getFullYear()} 0Machine. Built for laser and CNC workshops.</p>
          <p className="font-mono">Secure billing via Stripe · Cancel paid plans anytime</p>
        </div>
      </div>
    </footer>
  );
}
