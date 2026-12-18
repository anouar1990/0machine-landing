"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  ChevronDown,
  CreditCard,
  LogOut,
  Settings,
  Sparkles,
  User,
} from "lucide-react";
import {
  clearAllSharedAuthCookies,
  hasPossibleAuthSession,
} from "../lib/shared-auth-storage";
import { buildWorkspaceDestinationUrl } from "../lib/workspace-url";

function getDisplayIdentity(user) {
  if (!user) return { name: "", email: "", initials: "U", avatarUrl: null };
  const email = String(user.email || "").trim();
  const metaName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    (email ? email.split("@")[0] : "Member");
  const cleanName = String(metaName || "Member").trim();
  const parts = cleanName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : cleanName.slice(0, 2).toUpperCase();
  const rawAvatar = user.user_metadata?.avatar_url || user.user_metadata?.picture || null;
  const avatarUrl =
    typeof rawAvatar === "string" && /^https?:\/\//i.test(rawAvatar) ? rawAvatar : null;
  return { name: cleanName, email, initials, avatarUrl };
}

function getPlanBadgeStyle(plan, status) {
  const normalizedPlan = String(plan || "free").toLowerCase();
  const normalizedStatus = String(status || "free").toLowerCase();
  const isPaidActive =
    normalizedStatus === "active" || normalizedStatus === "trialing";

  if (normalizedPlan === "pro" && isPaidActive) {
    return {
      label: normalizedStatus === "trialing" ? "Pro Trial" : "Pro",
      className:
        "bg-[#B1FA63]/12 text-[#B1FA63] border border-[#B1FA63]/28",
    };
  }
  if (normalizedPlan === "starter" && isPaidActive) {
    return {
      label: normalizedStatus === "trialing" ? "Starter Trial" : "Starter",
      className:
        "bg-[#FE7733]/12 text-[#FE7733] border border-[#FE7733]/30",
    };
  }
  return {
    label: "Free",
    className:
      "bg-white/[0.06] text-[#A1A1AA] border border-white/[0.10]",
  };
}

/**
 * Lightweight, lazy-loaded Supabase auth state hook for the public Navbar.
 * Skips loading the 232KB Supabase SDK when no shared auth cookie or legacy
 * localStorage session is present, preserving Core Web Vitals for guests.
 */
export function useNavbarAuthState() {
  const [user, setUser] = useState(null);
  const [planInfo, setPlanInfo] = useState({ plan: "free", status: "free" });
  const [credits, setCredits] = useState(null);
  const [signingOut, setSigningOut] = useState(false);

  const supabaseRef = useRef(null);
  const authSubRef = useRef(null);
  const loadingModuleRef = useRef(false);
  const mountedRef = useRef(true);

  const fetchAccountSummary = useCallback(async (supabase, authUser) => {
    if (!supabase || !authUser?.id || !mountedRef.current) return;
    try {
      const [settingsRes, walletRes] = await Promise.all([
        supabase
          .from("user_settings")
          .select("plan, subscription_status")
          .eq("user_id", authUser.id)
          .maybeSingle(),
        supabase
          .from("ai_wallets")
          .select("balance")
          .eq("user_id", authUser.id)
          .maybeSingle(),
      ]);

      if (!mountedRef.current) return;

      if (!settingsRes.error && settingsRes.data) {
        setPlanInfo({
          plan: settingsRes.data.plan || "free",
          status: settingsRes.data.subscription_status || "free",
        });
      }
      if (
        !walletRes.error &&
        walletRes.data &&
        typeof walletRes.data.balance === "number"
      ) {
        setCredits(walletRes.data.balance);
      }
    } catch {
      // Display-only metadata; degrade quietly
    }
  }, []);

  const syncSession = useCallback(
    async ({ forceLoad = false } = {}) => {
      if (typeof window === "undefined") return;

      const possibleSession = hasPossibleAuthSession();
      if (!possibleSession && !supabaseRef.current && !forceLoad) {
        if (mountedRef.current) {
          setUser(null);
          setPlanInfo({ plan: "free", status: "free" });
          setCredits(null);
        }
        return;
      }

      if (!supabaseRef.current) {
        if (loadingModuleRef.current) return;
        loadingModuleRef.current = true;
        try {
          const mod = await import("../lib/supabase");
          if (!mountedRef.current) return;
          supabaseRef.current = mod.supabase;

          if (!authSubRef.current) {
            const { data } = mod.supabase.auth.onAuthStateChange(
              (_event, nextSession) => {
                if (!mountedRef.current) return;
                const nextUser = nextSession?.user ?? null;
                setUser(nextUser);
                if (nextUser) {
                  fetchAccountSummary(mod.supabase, nextUser);
                } else {
                  setPlanInfo({ plan: "free", status: "free" });
                  setCredits(null);
                }
              }
            );
            authSubRef.current = data?.subscription || null;
          }
        } catch {
          loadingModuleRef.current = false;
          return;
        }
        loadingModuleRef.current = false;
      }

      try {
        const {
          data: { session },
        } = await supabaseRef.current.auth.getSession();
        if (!mountedRef.current) return;
        const activeUser = session?.user ?? null;
        setUser(activeUser);
        if (activeUser) {
          fetchAccountSummary(supabaseRef.current, activeUser);
        } else {
          setPlanInfo({ plan: "free", status: "free" });
          setCredits(null);
        }
      } catch {
        // Ignore transient network errors
      }
    },
    [fetchAccountSummary]
  );

  useEffect(() => {
    mountedRef.current = true;
    syncSession();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "hidden") return;
      syncSession();
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      if (authSubRef.current) {
        authSubRef.current.unsubscribe();
        authSubRef.current = null;
      }
    };
  }, [syncSession]);

  const signOut = useCallback(async () => {
    setSigningOut(true);
    try {
      let client = supabaseRef.current;
      if (!client) {
        const mod = await import("../lib/supabase");
        client = mod.supabase;
        supabaseRef.current = client;
      }
      await client.auth.signOut();
    } catch {
      // Ensure local cookie state is still cleared even if remote revocation fails
    } finally {
      clearAllSharedAuthCookies();
      if (mountedRef.current) {
        setUser(null);
        setPlanInfo({ plan: "free", status: "free" });
        setCredits(null);
        setSigningOut(false);
      }
    }
  }, []);

  return {
    user,
    isAuthenticated: Boolean(user),
    planInfo,
    credits,
    signingOut,
    signOut,
  };
}

export default function AccountDropdown({
  user,
  planInfo,
  credits,
  signingOut,
  onSignOut,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const itemRefs = useRef([]);
  const menuId = useId();

  const identity = getDisplayIdentity(user);
  const badge = getPlanBadgeStyle(planInfo?.plan, planInfo?.status);

  useEffect(() => {
    setAvatarFailed(false);
  }, [identity.avatarUrl]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      itemRefs.current[0]?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  const handleMenuKeyDown = (e) => {
    const items = itemRefs.current.filter(Boolean);
    if (items.length === 0) return;
    const activeIndex = items.indexOf(document.activeElement);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(activeIndex + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(activeIndex - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  if (!user) return null;

  const menuItems = [
    {
      label: "My Account",
      icon: User,
      href: buildWorkspaceDestinationUrl("account"),
    },
    {
      label: "Billing & Subscription",
      icon: CreditCard,
      href: buildWorkspaceDestinationUrl("billing"),
    },
    {
      label: "AI Credits",
      icon: Sparkles,
      href: buildWorkspaceDestinationUrl("credits"),
      meta: typeof credits === "number" ? `${credits}` : null,
    },
    {
      label: "Settings",
      icon: Settings,
      href: buildWorkspaceDestinationUrl("settings"),
    },
  ];

  const showAvatarImage = Boolean(identity.avatarUrl && !avatarFailed);

  return (
    <div ref={rootRef} className="relative flex-shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Open account menu"
        className={`inline-flex items-center gap-2 rounded-full border transition-colors cursor-pointer motion-reduce:transition-none ${
          compact ? "p-1 min-w-[44px] min-h-[44px] justify-center" : "pl-1 pr-2.5 py-1 min-h-[40px]"
        } ${
          open
            ? "bg-[#18181D] border-[#FE7733]/50"
            : "bg-[#131316]/90 border-white/[0.10] hover:border-white/[0.20] hover:bg-[#18181D]"
        }`}
      >
        <span className="relative w-8 h-8 rounded-full overflow-hidden flex items-center justify-center bg-[#FE7733]/15 border border-[#FE7733]/35 text-[#FE7733] text-xs font-bold font-[Outfit] flex-shrink-0">
          {showAvatarImage ? (
            <img
              src={identity.avatarUrl}
              alt={identity.name}
              width={32}
              height={32}
              onError={() => setAvatarFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span aria-hidden="true">{identity.initials}</span>
          )}
        </span>
        {!compact && (
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={`text-[#A1A1AA] transition-transform duration-150 motion-reduce:transition-none ${
              open ? "rotate-180 text-[#FAFAFA]" : ""
            }`}
          />
        )}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Account navigation"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-[calc(100%+10px)] w-[272px] max-w-[calc(100vw-24px)] rounded-2xl border border-white/[0.10] bg-[#0E0E11]/95 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.72)] overflow-hidden z-[70] origin-top-right transition-all duration-150 motion-reduce:transition-none"
        >
          {/* User Header */}
          <div className="px-4 py-3.5 border-b border-white/[0.08] bg-[#131316]/70">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center bg-[#FE7733]/15 border border-[#FE7733]/35 text-[#FE7733] text-sm font-bold font-[Outfit] flex-shrink-0">
                {showAvatarImage ? (
                  <img
                    src={identity.avatarUrl}
                    alt={identity.name}
                    width={40}
                    height={40}
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span aria-hidden="true">{identity.initials}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#FAFAFA] truncate font-[Outfit]">
                    {identity.name}
                  </p>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide flex-shrink-0 ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
                {identity.email && (
                  <p className="text-xs text-[#A1A1AA] truncate mt-0.5">
                    {identity.email}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Navigation Items */}
          <div className="p-1.5">
            {menuItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  role="menuitem"
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181D] focus:bg-[#18181D] focus:text-[#FAFAFA] focus:outline-none transition-colors motion-reduce:transition-none"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon size={16} className="text-[#A1A1AA] flex-shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.meta !== null && item.meta !== undefined && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold font-mono bg-[#FE7733]/12 text-[#FE7733] border border-[#FE7733]/25">
                      {item.meta}
                    </span>
                  )}
                </a>
              );
            })}
          </div>

          {/* Sign Out */}
          <div className="p-1.5 border-t border-white/[0.08]">
            <button
              ref={(el) => {
                itemRefs.current[menuItems.length] = el;
              }}
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={async () => {
                setOpen(false);
                if (onSignOut) await onSignOut();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#F87171] hover:bg-[#EF4444]/10 focus:bg-[#EF4444]/10 focus:outline-none transition-colors cursor-pointer disabled:opacity-60 motion-reduce:transition-none"
            >
              <LogOut size={16} aria-hidden="true" />
              <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
