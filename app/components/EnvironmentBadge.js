"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertOctagon, AlertTriangle, Info, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { resolveEnvironmentIdentity } from "../lib/environment-identity";

function getPalette(status) {
  if (status === "production") {
    return {
      bar: "bg-red-950/60 border-red-500/40 text-red-100",
      pill: "bg-red-500 text-white",
      dot: "🔴",
      Icon: ShieldAlert,
    };
  }
  if (status === "mismatch") {
    return {
      bar: "bg-red-700 border-red-300 text-white",
      pill: "bg-white text-red-800",
      dot: "🚨",
      Icon: AlertOctagon,
    };
  }
  if (status === "unknown") {
    return {
      bar: "bg-amber-950/70 border-amber-500/50 text-amber-100",
      pill: "bg-amber-400 text-zinc-950",
      dot: "🟡",
      Icon: AlertTriangle,
    };
  }
  return {
    bar: "bg-[#FE7733]/15 border-[#FE7733]/40 text-orange-100",
    pill: "bg-[#FE7733] text-zinc-950",
    dot: "🟠",
    Icon: ShieldCheck,
  };
}

export default function EnvironmentBadge({ compact = false }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [stripeMode, setStripeMode] = useState("unknown");

  useEffect(() => {
    setMounted(true);
    fetch("/api/payment-gateways")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json && typeof json.stripeMode === "string") {
          setStripeMode(json.stripeMode);
        }
      })
      .catch(() => {});
  }, []);

  const identity = useMemo(() => {
    const hostname = mounted && typeof window !== "undefined" ? window.location.hostname : "";
    const origin = mounted && typeof window !== "undefined" ? window.location.origin : "";
    return resolveEnvironmentIdentity({
      hostname,
      origin,
      deploymentEnv:
        process.env.NEXT_PUBLIC_VERCEL_ENV ||
        process.env.NEXT_PUBLIC_APP_ENV ||
        process.env.NODE_ENV ||
        "",
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
      stripePublishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "",
      stripeGatewayMode: stripeMode,
      gitBranch: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF || "",
      commitSha: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || "",
    });
  }, [mounted, stripeMode]);

  const palette = getPalette(identity.status);
  const StatusIcon = palette.Icon;
  const stripeLabel =
    identity.stripeMode === "test"
      ? "Test Mode (Sandbox)"
      : identity.stripeMode === "live"
      ? "Live Mode (Real Payments)"
      : "Unverified";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-2 border rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:brightness-110 ${palette.bar} ${
          compact ? "max-w-full" : "w-full justify-center"
        }`}
        aria-label={`Environment: ${identity.badgeLabel}. Click for details.`}
      >
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-wide whitespace-nowrap ${palette.pill}`}>
          {palette.dot} {compact ? identity.shortLabel : identity.badgeLabel}
        </span>
        {!compact && <span className="truncate">{identity.warningText}</span>}
        <Info size={12} className="shrink-0 opacity-80" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-2xl bg-[#131316] border p-5 text-left shadow-2xl ${palette.bar.split(" ")[1]}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <StatusIcon size={17} />
                <h3 className="text-sm font-bold text-white">Environment Details</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close environment details"
                className="p-1.5 rounded-lg bg-white/5 text-gray-400 hover:text-white"
              >
                <X size={15} />
              </button>
            </div>

            <div className={`rounded-xl border p-3 mb-3 ${palette.bar}`}>
              <p className="text-xs font-black tracking-wide mb-1">
                {palette.dot} {identity.badgeLabel}
              </p>
              <p className="text-xs opacity-90">{identity.warningText}</p>
            </div>

            {identity.mismatchReasons.length > 0 && (
              <div className="rounded-xl border border-red-400/50 bg-red-950/60 p-3 mb-3 space-y-1">
                <p className="text-[10px] font-black tracking-wider text-red-300 uppercase">
                  Safety Violations Detected
                </p>
                {identity.mismatchReasons.map((reason, i) => (
                  <p key={i} className="text-xs text-red-100">
                    • {reason}
                  </p>
                ))}
              </div>
            )}

            <dl className="divide-y divide-white/[0.06] text-xs">
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-gray-400">Environment</dt>
                <dd className="text-white font-semibold uppercase">{identity.status.replace("_", " ")}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-gray-400">Application URL</dt>
                <dd className="text-white font-medium text-right break-all">{identity.appUrl}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-gray-400">Supabase Project Ref</dt>
                <dd className="text-white font-mono text-[11px]">{identity.supabaseRef}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-gray-400">Deployment Branch</dt>
                <dd className="text-white font-mono text-[11px]">{identity.deploymentBranch}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-gray-400">Commit SHA</dt>
                <dd className="text-white font-mono text-[11px]">{identity.commitSha}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-gray-400">Stripe Mode</dt>
                <dd
                  className={`font-semibold ${
                    identity.stripeMode === "live"
                      ? "text-red-300"
                      : identity.stripeMode === "test"
                      ? "text-[#B1FA63]"
                      : "text-amber-300"
                  }`}
                >
                  {stripeLabel}
                </dd>
              </div>
            </dl>

            <p className="text-[10px] text-zinc-500 text-center mt-3">
              Public diagnostic metadata only — no API keys, tokens, or secrets are displayed.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
