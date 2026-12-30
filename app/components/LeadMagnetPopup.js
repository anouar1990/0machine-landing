"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, CheckCircle2, X } from "lucide-react";

const POPUP_STORAGE_KEY = "0machine_lead_popup_v1";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 9000;
const EXIT_INTENT_MIN_MS = 3000;
const EXCLUDED_PREFIXES = ["/admin", "/login", "/auth", "/success", "/checkout", "/tools/snapcut-3d"];

function readPopupState() {
  try {
    const raw = window.localStorage.getItem(POPUP_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writePopupState(next) {
  try {
    window.localStorage.setItem(POPUP_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export default function LeadMagnetPopup() {
  const pathname = usePathname() || "";
  const [open, setOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);

  const isExcluded = EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  useEffect(() => {
    if (isExcluded || typeof window === "undefined") return undefined;
    if (document.documentElement.dataset.embed === "true") return undefined;

    const saved = readPopupState();
    if (saved?.submitted) return undefined;
    if (saved?.dismissedAt && Date.now() - Number(saved.dismissedAt) < DISMISS_TTL_MS) {
      return undefined;
    }

    let triggered = false;
    const mountedAt = Date.now();

    const triggerOpen = () => {
      if (triggered) return;
      const latest = readPopupState();
      if (latest?.submitted) return;
      if (latest?.dismissedAt && Date.now() - Number(latest.dismissedAt) < DISMISS_TTL_MS) {
        return;
      }
      triggered = true;
      setOpen(true);
    };

    const timer = window.setTimeout(triggerOpen, SHOW_DELAY_MS);

    const handleMouseLeave = (e) => {
      if (Date.now() - mountedAt < EXIT_INTENT_MIN_MS) return;
      if (e.clientY <= 4) {
        triggerOpen();
      }
    };

    document.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [isExcluded]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === "Escape") {
        writePopupState({ dismissedAt: Date.now() });
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  if (isExcluded || !open) return null;

  const handleClose = () => {
    if (!result) {
      writePopupState({ dismissedAt: Date.now() });
    }
    setOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMsg("Enter a valid email address");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/email/lead-magnet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          firstName: firstName.trim(),
          website,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Could not send your free pack");
        return;
      }
      writePopupState({ submitted: true, submittedAt: Date.now() });
      setResult({
        deliveredNow: Boolean(json.deliveredNow),
        alreadyEnrolled: Boolean(json.alreadyEnrolled),
        accountCreated: Boolean(json.accountCreated),
        magicLinkSent: Boolean(json.magicLinkSent),
        vaultUrl: json.vaultUrl || "https://app.0machine.com",
      });
    } catch {
      setErrorMsg("Network error, please try again");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-magnet-title"
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative w-full max-w-[680px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#141416] shadow-[0_16px_48px_rgba(0,0,0,0.48)] grid grid-cols-1 md:grid-cols-12">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close popup"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-[#141416]/85 border border-white/[0.08] text-[#A1A1A6] hover:text-[#EDEDED] hover:border-white/[0.16] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/40 cursor-pointer transition-[color,border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          <X size={16} strokeWidth={1.5} />
        </button>

        {/* Quiet chrome around the single rich moment: birch plywood laser-cut starter pack */}
        <div className="relative md:col-span-5 bg-[#0F0F10] min-h-[208px] md:min-h-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/nanobanana/free-100-laser-pack.jpg"
            alt="Birch plywood starter pack of 100 free laser-cut designs"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="md:col-span-7 p-6 flex flex-col justify-center">
          {result ? (
            <div className="space-y-4">
              <div className="space-y-2 pr-8">
                <div className="inline-flex items-center gap-2 text-[12px] font-mono text-[#4CC38A]">
                  <CheckCircle2 size={16} strokeWidth={1.5} />
                  <span>{result.alreadyEnrolled ? "Already enrolled" : "Sent to your inbox"}</span>
                </div>
                <h2
                  id="lead-magnet-title"
                  className="text-[22px] leading-[1.2] font-medium font-[Outfit] text-[#EDEDED]"
                >
                  {result.alreadyEnrolled
                    ? "Your email is already on the list"
                    : "Your 100 free designs are ready"}
                </h2>
                <p className="text-[13px] leading-[1.55] text-[#A1A1A6]">
                  {result.magicLinkSent
                    ? result.accountCreated
                      ? "We created your free 0Machine account and emailed a 1-click login link to open your 100 free designs (no password needed)."
                      : "We emailed a 1-click login link straight to your 0Machine workspace and 100 free designs."
                    : result.deliveredNow
                    ? "We emailed your access link. You can also open the 0Machine Design Vault right now below."
                    : "Your email is saved. Open the 0Machine Design Vault below to access the starter files and free CAD tools."}
                </p>
              </div>
              <a
                href={result.vaultUrl}
                className="inline-flex w-full h-10 items-center justify-center gap-2 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] active:scale-[0.98] text-[#111113] text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                Open 0Machine workspace
                <ArrowRight size={16} strokeWidth={1.5} />
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-2 pr-8">
                <p className="text-[12px] font-mono text-[#85858B]">
                  100 SVG &amp; DXF starter files
                </p>
                <h2
                  id="lead-magnet-title"
                  className="text-[22px] leading-[1.2] font-medium font-[Outfit] text-[#EDEDED]"
                >
                  Get 100 free laser-cut designs
                </h2>
                <p className="text-[13px] leading-[1.55] text-[#A1A1A6]">
                  Boxes, mandala coasters, ornaments, and layered art built for LightBurn, xTool, and Glowforge.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="lead-first-name" className="sr-only">First name</label>
                  <input
                    id="lead-first-name"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    autoComplete="given-name"
                    className="w-full h-10 rounded-lg border border-white/[0.08] hover:border-white/[0.16] bg-[#1C1C1F] px-3 text-[13px] text-[#EDEDED] placeholder-[#85858B] focus:border-[#FE7733]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/30 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                </div>
                <div>
                  <label htmlFor="lead-email" className="sr-only">Email address</label>
                  <input
                    id="lead-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    autoComplete="email"
                    className="w-full h-10 rounded-lg border border-white/[0.08] hover:border-white/[0.16] bg-[#1C1C1F] px-3 text-[13px] text-[#EDEDED] placeholder-[#85858B] focus:border-[#FE7733]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/30 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                </div>
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />
              </div>

              {errorMsg && (
                <p role="alert" className="text-[12px] text-[#E5484D]">
                  {errorMsg}
                </p>
              )}

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] active:scale-[0.98] disabled:opacity-60 text-[#111113] text-[13px] font-semibold inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 cursor-pointer transition-[background-color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  {submitting ? "Sending..." : "Send 100 free designs"}
                  {!submitting && <ArrowRight size={16} strokeWidth={1.5} />}
                </button>
                <p className="text-[12px] text-[#85858B]">
                  Unsubscribe in 1 click anytime
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
