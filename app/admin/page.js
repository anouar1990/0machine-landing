"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "../lib/supabase";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import EmailStudioPanel from "./EmailStudioPanel";
import TeamAdminsPanel from "./TeamAdminsPanel";
import AdminAgentDrawer from "./AdminAgentDrawer";
import { ALL_ADMIN_TABS } from "../lib/admin-roles";
import {
  Users,
  Mail,
  Database,
  Plus,
  Trash2,
  FileText,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  Eye,
  RefreshCw,
  Layers,
  Edit,
  BarChart2,
  TrendingUp,
  Zap,
  Menu,
  X,
  ExternalLink,
  FolderOpen,
  Search,
  Download,
  Gift,
  Tag,
  Coins,
  Activity,
  Upload,
  Reply,
  ShieldCheck,
  CreditCard,
  Copy,
  Lock,
  Bell,
  Volume2,
  Send,
  Bot,
} from "lucide-react";

const ADMIN_EMAILS = [
  "admin@0machine.com",
  "anouarkharbache@gmail.com",
  "cooldelodxf@gmail.com",
  "jocasisto@gmail.com",
  "anwarreal120@gmail.com",
  "admin@cooldelo.com",
  "anouar@cooldelo.com",
  "anouar.kharbache@gmail.com",
];

const BUILT_IN_TRIAL_CODES = [
  { code: "3DAYSFREE", reward: "3-Day Pro Trial", channel: "In-App Trial" },
  { code: "FREE3", reward: "3-Day Pro Trial", channel: "In-App Trial" },
  { code: "TRIAL3", reward: "3-Day Pro Trial", channel: "In-App Trial" },
  { code: "1MONTHFREE", reward: "30-Day Pro Access", channel: "VIP / Creator" },
  { code: "FREE30", reward: "30-Day Pro Access", channel: "VIP / Creator" },
  { code: "VIP30", reward: "30-Day Pro Access", channel: "VIP / Creator" },
  { code: "MAKER30", reward: "30-Day Pro Access", channel: "Community Promo" },
  { code: "0MACHINE100", reward: "30-Day Pro Access", channel: "Founder Giveaway" },
];

const DEFAULT_GATEWAYS_PREVIEW = [
  {
    id: "stripe",
    display_name: "Stripe (Cards, Apple Pay, Google Pay)",
    subtitle: "Dynamic checkout: Visa, Mastercard, Apple Pay, Google Pay & Link",
    enabled: true,
    mode: "live",
    sort_order: 1,
    isConfigured: true,
    usingEnvFallback: true,
    public_config: { badge: "Instant", short_label: "Card / Apple Pay" },
    secretMasks: { secret_key: "••••••••env", webhook_secret: "••••••••env" },
    webhookPath: "/api/webhooks/stripe",
  },
  {
    id: "paypal",
    display_name: "PayPal",
    subtitle: "Pay with PayPal balance, bank account, or PayPal Credit",
    enabled: false,
    mode: "live",
    sort_order: 2,
    isConfigured: false,
    usingEnvFallback: false,
    public_config: { badge: "PayPal", short_label: "PayPal" },
    secretMasks: {},
    webhookPath: "/api/webhooks/paypal",
  },
  {
    id: "nowpayments",
    display_name: "Crypto (BTC, USDT, ETH — NOWPayments)",
    subtitle: "300+ cryptocurrencies · Instant 30-Day / Annual Pro Pass & AI Credits",
    enabled: false,
    mode: "live",
    sort_order: 3,
    isConfigured: false,
    usingEnvFallback: false,
    public_config: { badge: "BTC / USDT", short_label: "Crypto (BTC/USDT)" },
    secretMasks: {},
    webhookPath: "/api/webhooks/nowpayments",
  },
  {
    id: "razorpay",
    display_name: "Razorpay",
    subtitle: "International Cards, UPI, Netbanking & Wallets",
    enabled: false,
    mode: "live",
    sort_order: 4,
    isConfigured: false,
    usingEnvFallback: false,
    public_config: { badge: "Global / UPI", short_label: "Razorpay" },
    secretMasks: {},
    webhookPath: "/api/webhooks/razorpay",
  },
];

const VALID_TABS = [
  "overview",
  "subscriptions",
  "messages",
  "gateways",
  "ai_wallet",
  "discounts",
  "email_studio",
  "analytics",
  "funnel",
  "designs",
  "blogs",
  "team",
];

export default function AdminDashboard() {
  const [session, setSession] = useState(null);
  const [viewerRole, setViewerRole] = useState("owner");
  const [viewerAllowedTabs, setViewerAllowedTabs] = useState(() => [...ALL_ADMIN_TABS]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [funnelDateFilter, setFunnelDateFilter] = useState("30d");

  // Core Console Data
  const [stats, setStats] = useState({ dbSize: 0, tableSizes: {} });
  const [usersList, setUsersList] = useState([]);
  const [usersGlobalSummary, setUsersGlobalSummary] = useState(null);
  const [serverDesignCategories, setServerDesignCategories] = useState([]);
  const [serverUnreadMessagesCount, setServerUnreadMessagesCount] = useState(null);
  const [messages, setMessages] = useState([]);
  const [designs, setDesigns] = useState([]);
  const [blogs, setBlogs] = useState([]);
  const [blogAgentOpen, setBlogAgentOpen] = useState(false);
  const [autoBlogConfig, setAutoBlogConfig] = useState({
    enabled: false,
    cadenceDays: 3,
    focusTopic: "",
    notifyBark: true,
    lastRunAt: null,
    lastSlug: null,
    lastTitle: null,
    lastError: null,
  });
  const [autoBlogDueInfo, setAutoBlogDueInfo] = useState(null);
  const [autoBlogBusy, setAutoBlogBusy] = useState("");
  const autoBlogLoadedRef = useRef(false);
  const [analyticsEvents, setAnalyticsEvents] = useState([]);
  const [aiSummary, setAiSummary] = useState({
    totalBalance: 0,
    totalPurchased: 0,
    totalUsed: 0,
    activeWallets: 0,
    manualReviewCount: 0,
    inflightDebitedCount: 0,
  });
  const [aiTransactions, setAiTransactions] = useState([]);
  const [pendingGenerations, setPendingGenerations] = useState([]);
  const [recraftStatus, setRecraftStatus] = useState(null);
  const [recraftRefreshing, setRecraftRefreshing] = useState(false);
  const [recraftAlertBusy, setRecraftAlertBusy] = useState(false);
  const [paginations, setPaginations] = useState({
    users: { page: 1, pageSize: 50, totalCount: 0, totalPages: 1 },
    designs: { page: 1, pageSize: 50, totalCount: 0, totalPages: 1 },
    messages: { page: 1, pageSize: 25, totalCount: 0, totalPages: 1 },
    transactions: { page: 1, pageSize: 30, totalCount: 0, totalPages: 1 },
    blogs: { page: 1, pageSize: 25, totalCount: 0, totalPages: 1 },
  });
  const [pageLoadingSection, setPageLoadingSection] = useState(null);
  const bootstrapLoadedRef = useRef(false);
  const audioCtxRef = useRef(null);
  const audioElRef = useRef(null);
  const [stripePromos, setStripePromos] = useState([]);
  const [stripeError, setStripeError] = useState(null);
  const [paymentGateways, setPaymentGateways] = useState(DEFAULT_GATEWAYS_PREVIEW);
  const [webhookEvents, setWebhookEvents] = useState([]);
  const [expandedGatewayId, setExpandedGatewayId] = useState("paypal");
  const [gatewayDrafts, setGatewayDrafts] = useState({});

  // Subscriptions Directory Filters & Manage Modal
  const [subDateFilter, setSubDateFilter] = useState("30d");
  const [riskFilter, setRiskFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all"); // 'all' | 'free' | 'starter' | 'pro' | 'trialing'
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [managedUser, setManagedUser] = useState(null);
  const [modalCredits, setModalCredits] = useState(50);
  const [modalCreditNote, setModalCreditNote] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  // AI Wallet Gifting Form
  const [giftTargetUserId, setGiftTargetUserId] = useState("");
  const [giftAmount, setGiftAmount] = useState(50);
  const [giftNote, setGiftNote] = useState("");

  // Stripe Promo Code Creation Form
  const [promoForm, setPromoForm] = useState({
    code: "",
    discountType: "percent",
    percentOff: 30,
    amountOffUsd: 10,
    duration: "once",
    durationInMonths: 3,
    maxRedemptions: "",
  });

  // Design Library Search, Filter, Edit & Bulk Import States
  const [designSearch, setDesignSearch] = useState("");
  const [designCategoryFilter, setDesignCategoryFilter] = useState("all");
  const [editingDesign, setEditingDesign] = useState(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkInputText, setBulkInputText] = useState("");

  // Form states
  const [loading, setLoading] = useState(false);
  const [designForm, setDesignForm] = useState({
    title: "",
    category: "Christmas",
    tags: "",
    thumbnail_url: "",
    file_url: "",
    file_type: "zip",
  });
  const [blogForm, setBlogForm] = useState({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    cover_image: "",
  });
  const [notification, setNotification] = useState({ text: "", type: "" });

  const isLocalMockSession = Boolean(session && !session.access_token);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (tabParam && VALID_TABS.includes(tabParam)) {
        setActiveTab(tabParam);
      }
    }

    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      setSession(initialSession);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const playChaChingSound = () => {
    const playSynthFallback = () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }

        const now = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.85, now);
        master.connect(ctx.destination);

        // Layer 1: "KA-" mechanical drawer latch burst & lever click (0 - 65ms)
        const noiseDuration = 0.055;
        const noiseBufferSize = Math.max(1, Math.floor(ctx.sampleRate * noiseDuration));
        const noiseBuffer = ctx.createBuffer(1, noiseBufferSize, ctx.sampleRate);
        const noiseData = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseBufferSize; i++) {
          noiseData[i] = Math.random() * 2 - 1;
        }

        const noiseSource = ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = "bandpass";
        noiseFilter.frequency.setValueAtTime(2600, now);
        noiseFilter.Q.setValueAtTime(2.2, now);
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.0001, now);
        noiseGain.gain.linearRampToValueAtTime(0.38, now + 0.003);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseDuration);
        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(master);
        noiseSource.start(now);
        noiseSource.stop(now + noiseDuration + 0.01);

        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = "triangle";
        clickOsc.frequency.setValueAtTime(420, now);
        clickOsc.frequency.exponentialRampToValueAtTime(125, now + 0.042);
        clickGain.gain.setValueAtTime(0.28, now);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        clickOsc.connect(clickGain);
        clickGain.connect(master);
        clickOsc.start(now);
        clickOsc.stop(now + 0.05);

        // Layer 2: Coin tray clink / shimmer (55ms - 130ms)
        const coinHits = [
          { freq: 3450, start: 0.055, dur: 0.022, gain: 0.12, type: "triangle" },
          { freq: 4720, start: 0.082, dur: 0.026, gain: 0.14, type: "sine" },
          { freq: 5980, start: 0.108, dur: 0.03, gain: 0.16, type: "triangle" },
        ];
        for (const hit of coinHits) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = hit.type;
          osc.frequency.setValueAtTime(hit.freq, now + hit.start);
          g.gain.setValueAtTime(0.0001, now + hit.start);
          g.gain.linearRampToValueAtTime(hit.gain, now + hit.start + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, now + hit.start + hit.dur);
          osc.connect(g);
          g.connect(master);
          osc.start(now + hit.start);
          osc.stop(now + hit.start + hit.dur + 0.005);
        }

        // Layer 3: "CHING!" classic brass cash-register bell (75ms - 1.25s)
        const bellStart = now + 0.075;
        const bellPartials = [
          { freq: 2093.0, gain: 0.34, decay: 1.15 }, // C7 fundamental
          { freq: 2793.8, gain: 0.2, decay: 0.95 },  // F7 bright partial
          { freq: 4186.0, gain: 0.26, decay: 0.85 }, // C8 octave ring
          { freq: 5587.7, gain: 0.14, decay: 0.55 }, // F8 brass shimmer
          { freq: 6271.9, gain: 0.11, decay: 0.45 }, // G8 metallic overtone
          { freq: 8372.0, gain: 0.08, decay: 0.22 }, // C9 bright strike ping
        ];
        for (const partial of bellPartials) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(partial.freq, bellStart);
          g.gain.setValueAtTime(0.0001, bellStart);
          g.gain.linearRampToValueAtTime(partial.gain, bellStart + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0001, bellStart + partial.decay);
          osc.connect(g);
          g.connect(master);
          osc.start(bellStart);
          osc.stop(bellStart + partial.decay + 0.02);
        }
      } catch (err) {
        console.warn("Cha-ching fallback synth failed:", err);
      }
    };

    try {
      if (typeof Audio !== "undefined") {
        if (!audioElRef.current) {
          audioElRef.current = new Audio("/sounds/0machine_alert.mp3");
          audioElRef.current.preload = "auto";
        }
        const audio = audioElRef.current;
        audio.currentTime = 0;
        audio.volume = 1.0;
        const p = audio.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => playSynthFallback());
        }
        return;
      }
    } catch {
      // Fallback to Web Audio synthesizer below
    }
    playSynthFallback();
  };

  const isAdminEmail = (rawEmail) => {
    if (!rawEmail) return false;
    const normalized = rawEmail.toLowerCase().trim();
    return ADMIN_EMAILS.some((adm) => adm.toLowerCase() === normalized);
  };

  const isAdmin = () =>
    session?.user?.app_metadata?.is_admin === true ||
    session?.user?.app_metadata?.is_staff === true ||
    isAdminEmail(session?.user?.email);

  useEffect(() => {
    if (session && isAdmin()) {
      fetchDashboardData();

      const realtimeChannel = supabase
        .channel("admin-purchase-alerts")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "analytics_events" },
          (payload) => {
            if (payload.new) {
              setAnalyticsEvents((prev) => [payload.new, ...prev.slice(0, 2499)]);
            }
            const eventName = payload.new?.event_name;
            if (
              eventName === "subscription_paid" ||
              eventName === "purchase" ||
              eventName === "checkout_started"
            ) {
              playChaChingSound();
              showNotification(
                `New ${eventName.replace(/_/g, " ")} recorded`,
                "success"
              );
              fetchDashboardData();
            }
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_settings" },
          (payload) => {
            const status = payload.new?.subscription_status;
            if (status === "active" || payload.new?.plan === "pro") {
              playChaChingSound();
              showNotification("Pro subscription updated", "success");
              fetchDashboardData();
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(realtimeChannel);
      };
    }
  }, [session?.user?.id, session?.access_token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (
        data.session &&
        data.session.user?.app_metadata?.is_admin !== true &&
        data.session.user?.app_metadata?.is_staff !== true &&
        !isAdminEmail(data.session.user?.email)
      ) {
        throw new Error("Unauthorized: You are not registered as an administrator or team member.");
      }
    } catch (err) {
      setAuthError(err.message);
      supabase.auth.signOut();
    } finally {
      setAuthLoading(false);
    }
  };

  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setAuthError("");
    try {
      const redirectTarget =
        typeof window !== "undefined"
          ? `${window.location.origin}/admin`
          : "https://www.0machine.com/admin";

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectTarget,
        },
      });
      if (error) throw error;
    } catch (err) {
      setAuthError(
        err.message || "Google authentication failed. Please use email & password below."
      );
      setGoogleLoading(false);
    }
  };

  const showNotification = (text, type = "success") => {
    setNotification({ text, type });
    setTimeout(() => setNotification({ text: "", type: "" }), 4200);
  };

  const callAdminApi = async (payload) => {
    if (!session?.access_token) {
      throw new Error(
        "Sign in with your real Admin Email or Google account to mutate live server/Stripe data."
      );
    }
    const res = await fetch("/api/admin/console", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || `Request failed (${res.status})`);
    }
    return json;
  };

  const fetchAdminSectionPage = async (section, paramsObj = {}) => {
    if (!session?.access_token) return null;
    setPageLoadingSection(section);
    try {
      const qs = new URLSearchParams({ section, ...paramsObj });
      const res = await fetch(`/api/admin/console?${qs.toString()}`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Failed to load ${section} page`);
      }

      if (section === "users") {
        setUsersList(json.users || []);
        if (json.usersSummary) setUsersGlobalSummary(json.usersSummary);
        if (json.pagination) {
          setPaginations((prev) => ({ ...prev, users: json.pagination }));
        }
      } else if (section === "designs") {
        setDesigns(json.designs || []);
        if (json.pagination) {
          setPaginations((prev) => ({ ...prev, designs: json.pagination }));
        }
      } else if (section === "messages") {
        setMessages(json.messages || []);
        if (typeof json.unreadMessagesCount === "number") {
          setServerUnreadMessagesCount(json.unreadMessagesCount);
        }
        if (json.pagination) {
          setPaginations((prev) => ({ ...prev, messages: json.pagination }));
        }
      } else if (section === "transactions") {
        setAiTransactions(json.aiTransactions || []);
        if (json.pagination) {
          setPaginations((prev) => ({ ...prev, transactions: json.pagination }));
        }
      } else if (section === "blogs") {
        setBlogs(json.blogs || []);
        if (json.pagination) {
          setPaginations((prev) => ({ ...prev, blogs: json.pagination }));
        }
      }
      return json;
    } catch (err) {
      showNotification(err.message, "error");
      return null;
    } finally {
      setPageLoadingSection(null);
    }
  };

  // Debounced server-side search & plan filtering across all users pages
  useEffect(() => {
    if (
      !bootstrapLoadedRef.current ||
      !session?.access_token ||
      !viewerAllowedTabs.includes("subscriptions")
    ) {
      return;
    }
    const timer = setTimeout(() => {
      fetchAdminSectionPage("users", {
        page: "1",
        pageSize: String(paginations.users.pageSize || 50),
        plan: planFilter,
        search: userSearchQuery.trim(),
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [userSearchQuery, planFilter, viewerAllowedTabs]);

  // Debounced server-side search & category filtering across all designs pages
  useEffect(() => {
    if (
      !bootstrapLoadedRef.current ||
      !session?.access_token ||
      !viewerAllowedTabs.includes("designs")
    ) {
      return;
    }
    const timer = setTimeout(() => {
      fetchAdminSectionPage("designs", {
        page: "1",
        pageSize: String(paginations.designs.pageSize || 50),
        category: designCategoryFilter,
        search: designSearch.trim(),
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [designSearch, designCategoryFilter, viewerAllowedTabs]);

  // Pre-index analyticsEvents in O(E) once per fetch instead of O(U * E) nested scans per keystroke
  const analyticsEventsIndex = useMemo(() => {
    const byUserId = new Map();
    const byEmail = new Map();
    for (const ev of analyticsEvents) {
      const uid = ev.user_id || ev.metadata?.user_id || ev.metadata?.userId || null;
      if (uid) {
        const bucket = byUserId.get(uid);
        if (bucket) bucket.push(ev);
        else byUserId.set(uid, [ev]);
      }
      const em = ev.metadata?.email ? String(ev.metadata.email).toLowerCase().trim() : null;
      if (em) {
        const bucket = byEmail.get(em);
        if (bucket) bucket.push(ev);
        else byEmail.set(em, [ev]);
      }
    }
    return { byUserId, byEmail };
  }, [analyticsEvents]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Real Authenticated Admin Session -> Fetch Unified Server Console Payload
      if (session?.access_token) {
        const res = await fetch("/api/admin/console", {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        const json = await res.json();
        if (res.status === 403) {
          setAuthError(json.error || "Access denied.");
          setSession(null);
          supabase.auth.signOut();
          return;
        }
        if (!res.ok) {
          throw new Error(json.error || "Failed to load server Admin Console data");
        }

        if (json.viewer) {
          const nextRole = json.viewer.role || "admin";
          const nextTabs = Array.isArray(json.viewer.allowedTabs)
            ? json.viewer.allowedTabs
            : [...ALL_ADMIN_TABS];
          setViewerRole(nextRole);
          setViewerAllowedTabs(nextTabs);
          setActiveTab((prev) => (nextTabs.includes(prev) ? prev : nextTabs[0] || "overview"));
        }

        setUsersList(json.users || []);
        if (json.usersSummary) setUsersGlobalSummary(json.usersSummary);
        if (Array.isArray(json.designCategories)) setServerDesignCategories(json.designCategories);
        if (typeof json.unreadMessagesCount === "number") {
          setServerUnreadMessagesCount(json.unreadMessagesCount);
        }
        setAiSummary(
          json.aiSummary || {
            totalBalance: 0,
            totalPurchased: 0,
            totalUsed: 0,
            activeWallets: 0,
            manualReviewCount: 0,
            inflightDebitedCount: 0,
          }
        );
        setAiTransactions(json.aiTransactions || []);
        setPendingGenerations(json.pendingGenerations || []);
        if (json.recraftStatus) {
          setRecraftStatus(json.recraftStatus);
        }
        setStripePromos(json.stripePromos || []);
        setStripeError(json.stripeError || null);
        if (Array.isArray(json.paymentGateways) && json.paymentGateways.length > 0) {
          setPaymentGateways(json.paymentGateways);
        }
        setWebhookEvents(json.webhookEvents || []);
        setDesigns(json.designs || []);
        setMessages(json.messages || []);
        setBlogs(json.blogs || []);
        setAnalyticsEvents(json.analyticsEvents || []);
        if (json.paginations) {
          setPaginations((prev) => ({ ...prev, ...json.paginations }));
        }
        if (json.dbStats) {
          setStats(json.dbStats);
        }
        bootstrapLoadedRef.current = true;
        return;
      }

      // Localhost 1-Click UI Preview Fallback (Read-only public tables, zero 401 noise)
      const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      const [dbRes, msgRes, designsRes, blogsRes, eventsRes] = await Promise.all([
        supabase.rpc("get_db_size"),
        supabase.from("contact_messages").select("*").order("created_at", { ascending: false }),
        supabase
          .from("designs")
          .select("id, title, description, category, tags, thumbnail_url, file_type, downloads_count, created_at, updated_at")
          .order("created_at", { ascending: false }),
        supabase.from("blogs").select("*").order("published_at", { ascending: false }),
        supabase
          .from("analytics_events")
          .select("*")
          .gte("created_at", ninetyDaysAgo)
          .order("created_at", { ascending: false })
          .limit(2000),
      ]);

      if (!dbRes.error && Array.isArray(dbRes.data) && dbRes.data.length > 0) {
        setStats({
          dbSize: dbRes.data[0].db_size_bytes || 0,
          tableSizes: dbRes.data[0].table_sizes || {},
        });
      }
      if (!msgRes.error && msgRes.data) setMessages(msgRes.data);
      if (!designsRes.error && designsRes.data) setDesigns(designsRes.data);
      if (!blogsRes.error && blogsRes.data) setBlogs(blogsRes.data);
      if (!eventsRes.error && eventsRes.data) setAnalyticsEvents(eventsRes.data);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
      showNotification(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // ADMIN MUTATION HANDLERS
  // ==========================================
  const handleMarkMessageRead = async (id, status) => {
    try {
      if (session?.access_token) {
        await callAdminApi({ action: "mark_message_read", id, status });
      } else {
        const { error } = await supabase.from("contact_messages").update({ status }).eq("id", id);
        if (error) throw error;
      }
      await fetchAdminSectionPage("messages", {
        page: String(paginations.messages.page || 1),
        pageSize: String(paginations.messages.pageSize || 25),
      });
      showNotification(`Message marked as ${status}`);
    } catch (err) {
      showNotification(err.message, "error");
    }
  };

  const handleDeleteMessage = async (id) => {
    if (!confirm("Are you sure you want to delete this message?")) return;
    try {
      if (session?.access_token) {
        await callAdminApi({ action: "delete_message", id });
      } else {
        const { error } = await supabase.from("contact_messages").delete().eq("id", id);
        if (error) throw error;
      }
      await fetchAdminSectionPage("messages", {
        page: String(paginations.messages.page || 1),
        pageSize: String(paginations.messages.pageSize || 25),
      });
      showNotification("Message deleted successfully");
    } catch (err) {
      showNotification(err.message, "error");
    }
  };

  const handleGiftCredits = async (targetUserId, creditsAmount, noteText) => {
    if (!targetUserId) {
      showNotification("Select a user first", "error");
      return;
    }
    setActionBusy(true);
    try {
      const idempotencyKey = `gift_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      await callAdminApi({
        action: "gift_credits",
        userId: targetUserId,
        credits: Number(creditsAmount),
        note: noteText,
        idempotencyKey,
      });
      showNotification(`+${creditsAmount} AI credits added to user wallet`);
      setGiftNote("");
      setModalCreditNote("");
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const handleRunAiCreditRecovery = async () => {
    setActionBusy(true);
    try {
      const res = await callAdminApi({ action: "run_ai_credit_recovery" });
      showNotification(
        `Recovery sweep complete: ${res.refundedCount || 0} refunded, ${res.escalatedManualReviewCount || 0
        } escalated to manual review.`
      );
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const handleRefreshRecraftUsage = async () => {
    if (!session?.access_token) {
      showNotification("Sign in with your real Admin account to check live Recraft balance.", "error");
      return;
    }
    setRecraftRefreshing(true);
    try {
      const res = await fetch("/api/admin/console?section=recraft_usage", {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to refresh Recraft balance");
      if (json.recraftStatus) {
        setRecraftStatus(json.recraftStatus);
        showNotification(
          json.recraftStatus.ok
            ? `Recraft balance updated: $${Number(json.recraftStatus.balanceUsd || 0).toFixed(2)} (${Number(json.recraftStatus.creditsUnits || 0).toLocaleString()} units)`
            : json.recraftStatus.error || "Recraft API balance unavailable",
          json.recraftStatus.ok ? "success" : "error"
        );
      }
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setRecraftRefreshing(false);
    }
  };

  const handleSendTestRecraftAlert = async () => {
    if (!session?.access_token) {
      showNotification("Sign in with your real Admin account to send a test alert email.", "error");
      return;
    }
    setRecraftAlertBusy(true);
    try {
      const res = await callAdminApi({ action: "test_recraft_alert" });
      if (res.recraftStatus) setRecraftStatus(res.recraftStatus);
      if (res.sent) {
        showNotification(`Test recharge alert sent to ${res.recipient}`);
      } else {
        showNotification(res.error || "Alert email could not be sent.", "error");
      }
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setRecraftAlertBusy(false);
    }
  };

  const handleOverridePlan = async (userId, plan, status, durationDays = null) => {
    setActionBusy(true);
    try {
      await callAdminApi({
        action: "override_plan",
        userId,
        plan,
        status,
        durationDays,
      });
      showNotification(
        `User updated to ${plan.toUpperCase()} (${status.toUpperCase()})${durationDays ? ` for ${durationDays} days` : ""
        }!`
      );
      setManagedUser(null);
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const handleExportUsersCsv = async (fallbackRows) => {
    let rowsToExport = fallbackRows || [];
    if (session?.access_token && riskFilter === "all") {
      try {
        const qs = new URLSearchParams({
          section: "users_export",
          plan: planFilter,
          search: userSearchQuery.trim(),
        });
        const res = await fetch(`/api/admin/console?${qs.toString()}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.users)) {
            rowsToExport = json.users;
          }
        }
      } catch {
        // fallback to loaded rows
      }
    }
    if (!rowsToExport || rowsToExport.length === 0) {
      showNotification("No users in the current filter to export.", "error");
      return;
    }
    const escapeCsv = (val) => {
      const str = String(val ?? "");
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      "email",
      "user_id",
      "plan",
      "subscription_status",
      "mrr_usd",
      "ai_credits_balance",
      "ai_lifetime_used",
      "created_at",
      "last_sign_in_at",
      "current_period_end",
      "stripe_customer_id",
    ];

    const lines = [
      headers.join(","),
      ...rowsToExport.map((u) =>
        [
          u.email,
          u.user_id,
          u.plan || "free",
          u.subscription_status || "free",
          getUserMRR(u),
          u.ai_balance ?? 0,
          u.ai_lifetime_used ?? 0,
          u.created_at || "",
          u.last_sign_in_at || "",
          u.current_period_end || "",
          u.stripe_customer_id || "",
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `0machine-users-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification(`Exported ${rowsToExport.length} users to CSV`);
  };

  const handleCreatePromo = async (e) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      const res = await callAdminApi({
        action: "create_promo",
        ...promoForm,
      });
      showNotification(`Stripe promo code ${res.code} created`);
      setPromoForm({
        code: "",
        discountType: "percent",
        percentOff: 30,
        amountOffUsd: 10,
        duration: "once",
        durationInMonths: 3,
        maxRedemptions: "",
      });
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const handleTogglePromo = async (promoId, nextActive) => {
    setActionBusy(true);
    try {
      await callAdminApi({
        action: "toggle_promo",
        promoId,
        active: nextActive,
      });
      showNotification(`Promo code ${nextActive ? "activated" : "deactivated"}`);
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const updateGatewayDraft = (gatewayId, field, value) => {
    setGatewayDrafts((prev) => ({
      ...prev,
      [gatewayId]: {
        ...(prev[gatewayId] || {}),
        [field]: value,
      },
    }));
  };

  const handleToggleGateway = async (gw) => {
    setActionBusy(true);
    try {
      await callAdminApi({
        action: "toggle_gateway",
        gatewayId: gw.id,
        enabled: !gw.enabled,
      });
      showNotification(
        `${gw.display_name} ${!gw.enabled ? "enabled at checkout" : "disabled."}`
      );
      await fetchDashboardData();
    } catch (err) {
      setExpandedGatewayId(gw.id);
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveGateway = async (gw) => {
    const draft = gatewayDrafts[gw.id] || {};
    const mode = draft.mode || gw.mode || "live";
    let publicConfig = {};
    let secrets = {};

    if (gw.id === "stripe") {
      publicConfig = {
        publishable_key: draft.publishable_key ?? gw.public_config?.publishable_key ?? "",
      };
      secrets = {
        secret_key: draft.secret_key || "",
        webhook_secret: draft.webhook_secret || "",
      };
    } else if (gw.id === "paypal") {
      publicConfig = {
        client_id: draft.client_id ?? gw.public_config?.client_id ?? "",
        webhook_id: draft.webhook_id ?? gw.public_config?.webhook_id ?? "",
      };
      secrets = {
        client_secret: draft.client_secret || "",
      };
    } else if (gw.id === "nowpayments") {
      secrets = {
        api_key: draft.api_key || "",
        ipn_secret: draft.ipn_secret || "",
      };
    } else if (gw.id === "razorpay") {
      publicConfig = {
        key_id: draft.key_id ?? gw.public_config?.key_id ?? "",
      };
      secrets = {
        key_secret: draft.key_secret || "",
        webhook_secret: draft.webhook_secret || "",
      };
    }

    setActionBusy(true);
    try {
      await callAdminApi({
        action: "save_gateway",
        gatewayId: gw.id,
        mode,
        publicConfig,
        secrets,
      });
      showNotification(`${gw.display_name} settings encrypted & saved!`);
      setGatewayDrafts((prev) => ({ ...prev, [gw.id]: { mode } }));
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const handleTestGateway = async (gw) => {
    setActionBusy(true);
    try {
      const res = await callAdminApi({
        action: "test_gateway",
        gatewayId: gw.id,
      });
      showNotification(res.message || `${gw.display_name} connection verified!`);
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const copyTextToClipboard = (txt, label = "Webhook URL") => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(txt);
      showNotification(`${label} copied to clipboard!`);
    }
  };

  const handleAddDesign = async (e) => {
    e.preventDefault();
    if (!designForm.title || !designForm.file_url) {
      showNotification("Title and File URL are required", "error");
      return;
    }
    try {
      const tagsArray = designForm.tags
        ? designForm.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
        : [];

      if (session?.access_token) {
        await callAdminApi({
          action: "create_design",
          ...designForm,
          tags: tagsArray,
        });
      } else {
        const { error } = await supabase.from("designs").insert([
          {
            title: designForm.title,
            category: designForm.category,
            tags: tagsArray,
            thumbnail_url: designForm.thumbnail_url || null,
            file_url: designForm.file_url,
            file_type: designForm.file_type,
            downloads_count: 0,
          },
        ]);
        if (error) throw error;
      }

      showNotification("Design asset added to Library!");
      setDesignForm({
        title: "",
        category: "Christmas",
        tags: "",
        thumbnail_url: "",
        file_url: "",
        file_type: "zip",
      });
      fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    }
  };

  const handleSaveDesignEdit = async (e) => {
    e.preventDefault();
    if (!editingDesign) return;
    setActionBusy(true);
    try {
      await callAdminApi({
        action: "update_design",
        id: editingDesign.id,
        title: editingDesign.title,
        category: editingDesign.category,
        file_type: editingDesign.file_type || "zip",
        file_url: editingDesign.file_url,
        thumbnail_url: editingDesign.thumbnail_url || "",
        tags: editingDesign.tagsInput,
      });
      showNotification("Design asset updated!");
      setEditingDesign(null);
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleDesignFreeSample = async (design) => {
    const existingTags = Array.isArray(design.tags) ? design.tags : [];
    const isCurrentlyFree = existingTags.some((t) => String(t).toLowerCase() === "free");
    const nextTags = isCurrentlyFree
      ? existingTags.filter((t) => String(t).toLowerCase() !== "free")
      : [...existingTags, "free"];

    setActionBusy(true);
    try {
      await callAdminApi({
        action: "update_design",
        id: design.id,
        title: design.title,
        category: design.category || "General",
        file_type: design.file_type || "zip",
        file_url: design.file_url,
        thumbnail_url: design.thumbnail_url || "",
        tags: nextTags,
      });
      showNotification(
        isCurrentlyFree ? "Switched design to PRO Vault tier" : "Marked design as FREE Sample!"
      );
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const parseBulkDesignsText = (raw) => {
    const trimmed = (raw || "").trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.filter((r) => r && r.title && r.file_url) : [];
      } catch {
        return [];
      }
    }
    // Parse CSV lines: title,category,file_url,thumbnail_url,file_type,tags
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const items = [];
    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim());
      if (i === 0 && parts[0].toLowerCase() === "title") continue;
      if (parts.length >= 3 && parts[0] && parts[2]) {
        items.push({
          title: parts[0],
          category: parts[1] || "General",
          file_url: parts[2],
          thumbnail_url: parts[3] || "",
          file_type: parts[4] || "zip",
          tags: parts.slice(5).join(";"),
        });
      }
    }
    return items;
  };

  const handleBulkImportDesigns = async (e) => {
    e.preventDefault();
    const parsedItems = parseBulkDesignsText(bulkInputText);
    if (parsedItems.length === 0) {
      showNotification(
        "Could not parse any valid designs. Use JSON array or CSV: title,category,file_url,thumbnail_url,file_type,tags",
        "error"
      );
      return;
    }
    setActionBusy(true);
    try {
      const res = await callAdminApi({
        action: "bulk_import_designs",
        items: parsedItems,
      });
      showNotification(`Imported ${res.importedCount} designs into Vault!`);
      setBulkInputText("");
      setShowBulkModal(false);
      await fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteDesign = async (id) => {
    if (!confirm("Are you sure you want to delete this design template?")) return;
    try {
      if (session?.access_token) {
        await callAdminApi({ action: "delete_design", id });
      } else {
        const { error } = await supabase.from("designs").delete().eq("id", id);
        if (error) throw error;
      }
      fetchDashboardData();
      showNotification("Design deleted successfully");
    } catch (err) {
      showNotification(err.message, "error");
    }
  };

  const handleAddBlog = async (e) => {
    e.preventDefault();
    if (!blogForm.title || !blogForm.slug || !blogForm.content) {
      showNotification("Title, Slug, and Content are required", "error");
      return;
    }
    try {
      const cleanSlug = blogForm.slug.toLowerCase().trim().replace(/\s+/g, "-");
      if (session?.access_token) {
        await callAdminApi({
          action: "create_blog",
          title: blogForm.title,
          slug: cleanSlug,
          excerpt: blogForm.excerpt || null,
          content: blogForm.content,
          cover_image: blogForm.cover_image || null,
        });
      } else {
        const payload = {
          title: blogForm.title,
          slug: cleanSlug,
          excerpt: blogForm.excerpt || null,
          content: blogForm.content,
          cover_image: blogForm.cover_image || null,
          author: "0Machine Team",
        };
        const { error } = await supabase.from("blogs").insert([payload]);
        if (error) throw error;
      }

      showNotification("Blog post published successfully!");
      setBlogForm({ title: "", slug: "", excerpt: "", content: "", cover_image: "" });
      fetchDashboardData();
    } catch (err) {
      showNotification(err.message, "error");
    }
  };

  const handleDeleteBlog = async (id) => {
    if (!confirm("Are you sure you want to delete this blog post?")) return;
    try {
      if (session?.access_token) {
        await callAdminApi({ action: "delete_blog", id });
      } else {
        const { error } = await supabase.from("blogs").delete().eq("id", id);
        if (error) throw error;
      }
      fetchDashboardData();
      showNotification("Blog post deleted successfully");
    } catch (err) {
      showNotification(err.message, "error");
    }
  };

  const handleExecuteBlogAgentAction = async (action, overrideType = "") => {
    if (!action) return;
    const effectiveType = overrideType || action.type;

    if (effectiveType === "fill_blog_form") {
      setBlogForm({
        title: action.title || "",
        slug: action.slug || "",
        excerpt: action.excerpt || "",
        content: action.content || "",
        cover_image: action.cover_image || "",
      });
      setBlogAgentOpen(false);
      showNotification("Draft loaded into the blog editor");
      return;
    }

    if (effectiveType === "publish_blog") {
      await callAdminApi({
        action: "create_blog",
        title: action.title,
        slug: action.slug,
        excerpt: action.excerpt || null,
        content: action.content,
        cover_image: action.cover_image || null,
        author: action.author || "0Machine Engineering Team",
      });
      showNotification(`Published /blog/${action.slug}`);
      await fetchAdminSectionPage("blogs", {
        page: "1",
        pageSize: String(paginations.blogs.pageSize || 25),
      });
      return;
    }

    if (effectiveType === "update_blog") {
      await callAdminApi({
        action: "update_blog",
        id: action.id,
        title: action.title,
        slug: action.slug,
        excerpt: action.excerpt || null,
        content: action.content,
        cover_image: action.cover_image || null,
        author: action.author || "0Machine Engineering Team",
      });
      showNotification(`Updated /blog/${action.slug}`);
      await fetchAdminSectionPage("blogs", {
        page: String(paginations.blogs.page || 1),
        pageSize: String(paginations.blogs.pageSize || 25),
      });
      return;
    }

    throw new Error(`Unsupported blog agent action: ${effectiveType}`);
  };

  useEffect(() => {
    if (activeTab !== "blogs" || !session?.access_token || autoBlogLoadedRef.current) return;
    autoBlogLoadedRef.current = true;
    fetch("/api/admin/blogs/agent", {
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.ok) return;
        if (json.config) setAutoBlogConfig(json.config);
        setAutoBlogDueInfo(json.dueInfo || null);
      })
      .catch(() => {
        autoBlogLoadedRef.current = false;
      });
  }, [activeTab, session?.access_token]);

  const handleSaveAutoBlog = async (patch = {}) => {
    if (!session?.access_token) return;
    setAutoBlogBusy("save");
    try {
      const next = { ...autoBlogConfig, ...patch };
      const res = await fetch("/api/admin/blogs/agent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "save_autopilot",
          enabled: next.enabled,
          cadenceDays: Number(next.cadenceDays) || 3,
          focusTopic: next.focusTopic || "",
          notifyBark: next.notifyBark !== false,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to save Auto-Blog settings");
      if (json.config) setAutoBlogConfig(json.config);
      setAutoBlogDueInfo(json.dueInfo || null);
      showNotification(
        json.config?.enabled
          ? `Auto-Blog enabled (every ${json.config.cadenceDays}d at 14:00 UTC)`
          : "Auto-Blog paused"
      );
    } catch (err) {
      showNotification(err.message || "Could not save Auto-Blog settings", "error");
    } finally {
      setAutoBlogBusy("");
    }
  };

  const handleRunAutoBlogNow = async () => {
    if (!session?.access_token) return;
    setAutoBlogBusy("run");
    try {
      const res = await fetch("/api/admin/blogs/agent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "run_autopilot_now" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Auto-Blog generation failed");
      if (json.config) setAutoBlogConfig(json.config);
      setAutoBlogDueInfo({ due: false, reason: "waiting_cadence", nextDueAt: null });
      showNotification(`Published /blog/${json.article?.slug}`);
      await fetchAdminSectionPage("blogs", {
        page: "1",
        pageSize: String(paginations.blogs.pageSize || 25),
      });
    } catch (err) {
      showNotification(err.message || "Auto-Blog publish failed", "error");
    } finally {
      setAutoBlogBusy("");
    }
  };

  const getStripePortalLink = (stripeCustId) => {
    if (!stripeCustId) return "#";
    return `https://dashboard.stripe.com/customers/${stripeCustId}`;
  };

  const buildMailtoReplyLink = (msg) => {
    const subject = encodeURIComponent("Re: Your 0Machine Workshop Inquiry");
    const quoted = (msg.message || "")
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n");
    const body = encodeURIComponent(
      `Hi ${msg.name || "there"},\n\nThanks for reaching out to 0Machine!\n\n\nBest regards,\nAnouar — 0Machine Team\nhttps://www.0machine.com\n\n--- Original Message ---\n${quoted}`
    );
    return `mailto:${msg.email}?subject=${subject}&body=${body}`;
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090B] text-white">
        <RefreshCw className="animate-spin text-accent-500 mr-3" size={24} />
        <span>Loading session...</span>
      </div>
    );
  }

  // Not Logged In or Not Admin Login Form
  if (!session || !isAdmin()) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen pt-32 pb-24 relative z-10 flex items-center justify-center px-6 bg-[#09090B]">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-8 w-full max-w-md">
            <div className="text-center mb-6">
              <img
                src="/logo.webp"
                alt="0Machine"
                width={132}
                height={33}
                className="h-8 w-auto object-contain mx-auto"
              />
              <h1 className="text-xl font-medium text-[#FAFAFA] mt-4">Admin console</h1>
              <p className="text-[#71717A] text-xs mt-1">Sign in with a verified administrator account</p>
            </div>

            {authError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-xs mb-4 flex items-center gap-2">
                <AlertTriangle size={14} />
                <span>{authError}</span>
              </div>
            )}

            {!session ? (
              <div className="space-y-4">
                {/* Localhost Developer Instant Access */}
                {typeof window !== "undefined" &&
                  (window.location.hostname === "localhost" ||
                    window.location.hostname === "127.0.0.1") && (
                    <button
                      type="button"
                      onClick={() => {
                        setSession({
                          user: {
                            id: "09dcc15b-75cb-46ad-b664-8138383ec5c9",
                            email: "admin@0machine.com",
                          },
                        });
                      }}
                      className="w-full bg-[#18181B] hover:bg-[#202024] border border-white/[0.12] text-[#B1FA63] font-medium py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors text-xs cursor-pointer"
                    >
                      <Zap size={14} strokeWidth={1.6} />
                      <span>Localhost admin preview</span>
                    </button>
                  )}

                {/* Google Sign-In Button */}
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={googleLoading}
                  className="w-full bg-white text-gray-900 font-semibold text-sm py-2.5 px-4 rounded-xl flex items-center justify-center gap-3 hover:bg-gray-100 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {googleLoading ? (
                    <>
                      <RefreshCw className="animate-spin text-gray-900" size={18} />
                      <span>Connecting to Google...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                      <span>Sign In with Google</span>
                    </>
                  )}
                </button>

                <div className="relative my-4 flex items-center justify-center">
                  <div className="border-t border-white/10 w-full"></div>
                  <span className="bg-[#09090B] px-3 text-[10px] uppercase font-semibold text-gray-500 shrink-0">
                    or password
                  </span>
                  <div className="border-t border-white/10 w-full"></div>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1 font-medium">
                      Administrator Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500 transition-colors text-sm"
                      placeholder="admin@0machine.com"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1 font-medium">Password</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-accent-500 transition-colors text-sm"
                      placeholder="••••••••"
                      required
                    />
                  </div>
                  <button type="submit" className="w-full glow-btn text-sm py-2.5 mt-2">
                    Authenticate Admin
                  </button>
                </form>
              </div>
            ) : (
              <div className="text-center space-y-4">
                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 p-3 rounded-lg text-xs flex items-center gap-2">
                  <AlertTriangle size={14} />
                  <span>
                    Access Denied: <strong>{session.user.email}</strong> is not listed as an
                    administrator.
                  </span>
                </div>
                <button
                  onClick={() => supabase.auth.signOut()}
                  className="w-full bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl py-2.5 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <LogOut size={16} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </main>
        <Footer />
      </>
    );
  }

  // ==========================================
  // DERIVED METRICS & FILTERS
  // ==========================================
  const unreadMessagesCount =
    serverUnreadMessagesCount !== null
      ? serverUnreadMessagesCount
      : messages.filter((m) => m.status === "unread").length;
  const totalUsersCount = usersGlobalSummary?.totalUsers ?? paginations.users.totalCount ?? usersList.length;
  const totalMessagesCount = paginations.messages.totalCount || messages.length;
  const totalDesignsCount = paginations.designs.totalCount || designs.length;
  const activeSubsCount =
    usersGlobalSummary?.activeSubsCount ??
    usersList.filter(
      (u) => u.subscription_status === "active" || u.subscription_status === "trialing"
    ).length;
  const activeStripePromosCount = stripePromos.filter((p) => p.active).length;

  const getUserMRR = (user) => {
    if (!user) return 0;
    const isPaidActive =
      user.subscription_status === "active" ||
      (user.plan === "pro" &&
        user.subscription_status !== "trialing" &&
        user.subscription_status !== "free" &&
        user.subscription_status !== "cancelled" &&
        user.subscription_status !== "canceled") ||
      (user.plan === "starter" && user.subscription_status === "active");
    if (!isPaidActive) return 0;
    if (
      user.subscription_price_id === "price_1TuaQVGNkz6GTxuMi59lGKB5" ||
      user.plan === "industrial"
    )
      return 69;
    if (
      user.subscription_price_id === "price_1TAtn4GNkz6GTxuMwTn9DjU3" ||
      user.subscription_price_id === "price_1U0sHpGNkz6GTxuMMsaB6NUp" ||
      user.plan === "starter" ||
      user.plan === "hobbyist"
    )
      return 9;
    return 19;
  };

  const getUserActivityInfo = (user) => {
    const userId = user.user_id;
    const uEmail = user.email ? user.email.toLowerCase().trim() : "";

    const byIdEvents = (userId && analyticsEventsIndex.byUserId.get(userId)) || [];
    const byEmailEvents = (uEmail && analyticsEventsIndex.byEmail.get(uEmail)) || [];
    const userEvents =
      byIdEvents.length > 0 && byEmailEvents.length > 0
        ? Array.from(new Set([...byIdEvents, ...byEmailEvents]))
        : byIdEvents.length > 0
          ? byIdEvents
          : byEmailEvents;

    let lastActiveMs = Math.max(
      user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : 0,
      user.updated_at ? new Date(user.updated_at).getTime() : 0
    );
    userEvents.forEach((e) => {
      const t = new Date(e.created_at).getTime();
      if (t > lastActiveMs) lastActiveMs = t;
    });

    const signupMs = user.created_at ? new Date(user.created_at).getTime() : 0;
    const nowMs = Date.now();
    const twentyFourHoursMs = 24 * 60 * 60 * 1000;

    const eventsAfter24h = userEvents.filter(
      (e) => new Date(e.created_at).getTime() > signupMs + twentyFourHoursMs
    );
    const hasReturnedAfter24h =
      lastActiveMs > signupMs + twentyFourHoursMs || eventsAfter24h.length > 0;
    const isNeverReturned =
      signupMs > 0 && nowMs - signupMs > twentyFourHoursMs && !hasReturnedAfter24h;

    const activationEvents = userEvents.filter((e) =>
      [
        "activated",
        "cost_calculated",
        "project_created",
        "quote_created",
        "invoice_created",
        "material_added",
        "ai_message_sent",
      ].includes(e.event_name)
    );
    const isNeverActivated = activationEvents.length === 0 && (user.ai_lifetime_used || 0) === 0;

    const isPro =
      user.subscription_status === "active" ||
      user.subscription_status === "trialing" ||
      user.plan === "pro";
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    const isInactivePro = isPro && (lastActiveMs === 0 || nowMs - lastActiveMs > fourteenDaysMs);

    const activeDaysCount = new Set(
      userEvents.map((e) => (e.created_at ? e.created_at.slice(0, 10) : ""))
    ).size;
    const isHighlyActive =
      activeDaysCount >= 3 || userEvents.length >= 8 || (user.ai_lifetime_used || 0) >= 3;

    return {
      lastActiveMs,
      isNeverReturned,
      isNeverActivated,
      isInactivePro,
      isHighlyActive,
      mrr: getUserMRR(user),
    };
  };

  const usersWithStats = usersList.map((u) => ({ user: u, stats: getUserActivityInfo(u) }));

  const neverReturnedUsers = usersWithStats.filter((item) => item.stats.isNeverReturned);
  const neverActivatedUsers = usersWithStats.filter((item) => item.stats.isNeverActivated);
  const inactiveProUsers = usersWithStats.filter((item) => item.stats.isInactivePro);
  const highlyActiveUsers = usersWithStats.filter((item) => item.stats.isHighlyActive);

  const inactiveProMRR = inactiveProUsers.reduce((sum, item) => sum + item.stats.mrr, 0);

  const freeUsersCount =
    usersGlobalSummary?.freeUsersCount ??
    usersList.filter(
      (u) =>
        u.subscription_status !== "active" &&
        u.subscription_status !== "trialing" &&
        u.plan !== "pro" &&
        u.plan !== "starter"
    ).length;
  const proUsersCount =
    usersGlobalSummary?.proUsersCount ??
    usersList.filter(
      (u) =>
        u.subscription_status === "active" ||
        u.subscription_status === "trialing" ||
        u.plan === "pro"
    ).length;
  const activeSubsCountFull =
    usersGlobalSummary?.activeSubsCount ??
    usersList.filter(
      (u) => u.subscription_status === "active" || u.subscription_status === "trialing"
    ).length;
  const currentMRR =
    usersGlobalSummary?.currentMRR ?? usersList.reduce((sum, u) => sum + getUserMRR(u), 0);

  const getPeriodCutoffMs = (filter) => {
    if (filter === "7d") return 7 * 24 * 60 * 60 * 1000;
    if (filter === "30d") return 30 * 24 * 60 * 60 * 1000;
    if (filter === "90d") return 90 * 24 * 60 * 60 * 1000;
    return 0;
  };

  const periodCutoffMs = getPeriodCutoffMs(subDateFilter);
  const isWithinPeriod = (dateStr) => {
    if (!dateStr || periodCutoffMs === 0) return true;
    const t = new Date(dateStr).getTime();
    return Date.now() - t <= periodCutoffMs;
  };

  const periodNewUpgrades = usersList.filter(
    (u) =>
      (u.subscription_status === "active" || u.plan === "pro") &&
      isWithinPeriod(u.created_at || u.updated_at)
  ).length;

  const periodCancellations = usersList.filter(
    (u) =>
      (u.cancel_at_period_end === true ||
        u.subscription_status === "canceled" ||
        u.subscription_status === "cancelled") &&
      isWithinPeriod(u.updated_at)
  ).length;

  const periodFailedPayments = usersList.filter(
    (u) => u.subscription_status === "past_due" && isWithinPeriod(u.updated_at)
  ).length;

  const periodRevenue = usersList
    .filter(
      (u) =>
        (u.subscription_status === "active" || u.plan === "pro") &&
        isWithinPeriod(u.created_at || u.updated_at)
    )
    .reduce((sum, u) => sum + getUserMRR(u), 0);

  // Combined Search + Plan + Risk Signal Filter for Subscriptions Directory
  const getFilteredUsers = () => {
    let base = usersList;
    if (riskFilter === "never_returned") base = neverReturnedUsers.map((i) => i.user);
    else if (riskFilter === "never_activated") base = neverActivatedUsers.map((i) => i.user);
    else if (riskFilter === "inactive_pro") base = inactiveProUsers.map((i) => i.user);
    else if (riskFilter === "highly_active") base = highlyActiveUsers.map((i) => i.user);

    if (planFilter === "free") {
      base = base.filter(
        (u) =>
          (u.plan || "free") === "free" &&
          u.subscription_status !== "active" &&
          u.subscription_status !== "trialing"
      );
    } else if (planFilter === "starter") {
      base = base.filter((u) => u.plan === "starter");
    } else if (planFilter === "pro") {
      base = base.filter((u) => u.plan === "pro" || u.subscription_status === "active");
    } else if (planFilter === "trialing") {
      base = base.filter((u) => u.subscription_status === "trialing");
    }

    const q = userSearchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (u) =>
          (u.email && u.email.toLowerCase().includes(q)) ||
          (u.user_id && u.user_id.toLowerCase().includes(q)) ||
          (u.stripe_customer_id && u.stripe_customer_id.toLowerCase().includes(q)) ||
          (u.plan && u.plan.toLowerCase().includes(q))
      );
    }
    return base;
  };

  const filteredUsersList = getFilteredUsers();

  // Filtered Designs List (Uses server categories when available)
  const designCategories =
    serverDesignCategories.length > 0
      ? serverDesignCategories
      : Array.from(new Set(designs.map((d) => d.category).filter(Boolean))).sort();

  const filteredDesigns = designs.filter((d) => {
    const tags = Array.isArray(d.tags) ? d.tags : [];
    const isFreeSample = tags.some((t) => String(t).toLowerCase() === "free");

    if (designCategoryFilter === "__free__" && !isFreeSample) return false;
    if (
      designCategoryFilter !== "all" &&
      designCategoryFilter !== "__free__" &&
      d.category !== designCategoryFilter
    ) {
      return false;
    }

    const q = designSearch.trim().toLowerCase();
    if (q) {
      const inTitle = (d.title || "").toLowerCase().includes(q);
      const inCat = (d.category || "").toLowerCase().includes(q);
      const inTags = tags.some((t) => String(t).toLowerCase().includes(q));
      return inTitle || inCat || inTags;
    }
    return true;
  });

  // Built-in Trial Code Redemptions from analytics_events
  const trialPromoRedemptions = {};
  analyticsEvents
    .filter((e) => e.event_name === "promo_code_applied")
    .forEach((e) => {
      const c = String(e.metadata?.code || e.metadata?.promo_code || "")
        .toUpperCase()
        .trim();
      if (c) trialPromoRedemptions[c] = (trialPromoRedemptions[c] || 0) + 1;
    });

  const formatRelativeTime = (dateInput) => {
    if (!dateInput) return "Never";
    const ms = typeof dateInput === "number" ? dateInput : new Date(dateInput).getTime();
    if (!ms || Number.isNaN(ms)) return "Never";
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  const describeActivityEvent = (ev) => {
    const name = ev.event_name || "event";
    const meta = ev.metadata || {};
    if (name === "pageview") {
      return {
        badge: "Page View",
        color: "bg-white/[0.06] text-gray-300 border-white/10",
        detail: ev.page_path || "/",
      };
    }
    if (name === "signup_started" || name === "hero_primary_cta_click") {
      return {
        badge: "Signup Intent",
        color: "bg-[#B1FA63]/15 text-[#B1FA63] border-[#B1FA63]/30",
        detail: `Source: ${meta.source || ev.page_path || "hero"}`,
      };
    }
    if (name === "pricing_plan_click") {
      return {
        badge: "Pricing Click",
        color: "bg-[#FE7733]/15 text-[#FE7733] border-[#FE7733]/30",
        detail: `Plan: ${(meta.plan || "pro").toUpperCase()} (${meta.billing_cycle || "monthly"})`,
      };
    }
    if (
      name === "cad_generator_click" ||
      name === "ai_studio_click" ||
      name === "design_vault_click"
    ) {
      return {
        badge: "Tool Demo",
        color: "bg-blue-500/15 text-blue-300 border-blue-500/30",
        detail: `${name.replace(/_/g, " ")} · ${meta.generator || meta.action || meta.source || "landing"}`,
      };
    }
    if (name === "subscription_paid" || name === "purchase" || name === "checkout_started") {
      return {
        badge: "Revenue",
        color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/35",
        detail: `${name.replace(/_/g, " ").toUpperCase()} ${meta.email || ""}`,
      };
    }
    if (name === "promo_code_applied") {
      return {
        badge: "Promo Used",
        color: "bg-[#18181B] text-[#A1A1AA] border-white/[0.12]",
        detail: `Code: ${meta.code || "TRIAL"}`,
      };
    }
    return {
      badge: name.replace(/_/g, " "),
      color: "bg-white/[0.05] text-gray-300 border-white/10",
      detail: ev.page_path || meta.source || "—",
    };
  };

  // ==========================================
  // SHOPIFY-STYLE VERTICAL SIDEBAR STRUCTURE
  // ==========================================
  const navGroups = [
    {
      group: "Workspace",
      items: [
        { id: "overview", label: "Overview", icon: Layers },
        {
          id: "subscriptions",
          label: "Subscriptions",
          icon: Users,
          badge: totalUsersCount,
        },
        {
          id: "messages",
          label: "Inquiries",
          icon: Mail,
          badge: unreadMessagesCount,
          badgeAlert: unreadMessagesCount > 0,
        },
        {
          id: "team",
          label: "Team & Admins",
          icon: ShieldCheck,
        },
      ],
    },
    {
      group: "Monetization & AI",
      items: [
        {
          id: "gateways",
          label: "Payment Gateways",
          icon: CreditCard,
          badge: paymentGateways.filter((g) => g.enabled).length,
        },
        {
          id: "ai_wallet",
          label: "AI Credits & Wallet",
          icon: Coins,
          badge: aiSummary.activeWallets,
        },
        {
          id: "discounts",
          label: "Discounts & Promos",
          icon: Tag,
          badge: activeStripePromosCount,
        },
        {
          id: "email_studio",
          label: "Email Studio",
          icon: Send,
        },
      ],
    },
    {
      group: "Analytics & CRO",
      items: [
        { id: "analytics", label: "Live Analytics", icon: BarChart2 },
        { id: "funnel", label: "Conversion Funnel", icon: TrendingUp },
      ],
    },
    {
      group: "Content & Assets",
      items: [
        { id: "designs", label: "Design Library", icon: FolderOpen, badge: totalDesignsCount },
        { id: "blogs", label: "SEO Blogs", icon: FileText },
      ],
    },
  ];

  const visibleNavGroups = navGroups
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => viewerAllowedTabs.includes(item.id)),
    }))
    .filter((section) => section.items.length > 0);

  const activeNavItem =
    visibleNavGroups.flatMap((g) => g.items).find((item) => item.id === activeTab) ||
    visibleNavGroups[0]?.items[0] ||
    navGroups[0].items[0];

  const renderPaginationControls = (sectionKey, paginationObj, onSelectPage) => {
    if (!paginationObj || paginationObj.totalPages <= 1) return null;
    const busy = pageLoadingSection === sectionKey;
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-white/10 text-xs">
        <span className="text-gray-400 font-mono">
          Page <strong className="text-white">{paginationObj.page}</strong> of{" "}
          <strong className="text-white">{paginationObj.totalPages}</strong> ·{" "}
          <strong className="text-[#B1FA63]">{paginationObj.totalCount}</strong> total records
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy || paginationObj.page <= 1}
            onClick={() => onSelectPage(paginationObj.page - 1)}
            className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 disabled:opacity-40 border border-white/10 text-white font-semibold cursor-pointer"
          >
            ← Previous
          </button>
          <button
            type="button"
            disabled={busy || paginationObj.page >= paginationObj.totalPages}
            onClick={() => onSelectPage(paginationObj.page + 1)}
            className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 disabled:opacity-40 border border-white/10 text-white font-semibold cursor-pointer"
          >
            Next →
          </button>
        </div>
      </div>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col justify-between h-full">
      <div className="overflow-y-auto">
        <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.08]">
          <a href="/admin" className="flex items-center gap-2 min-w-0">
            <img
              src="/logo.webp"
              alt="0Machine"
              width={116}
              height={29}
              className="h-6 w-auto object-contain"
            />
            <span className="px-1.5 py-0.5 rounded-md bg-[#18181B] border border-white/[0.08] text-[10px] font-mono font-medium text-[#A1A1AA]">
              Admin
            </span>
          </a>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors"
          >
            <X size={16} strokeWidth={1.6} />
          </button>
        </div>

        <nav aria-label="Admin sections" className="p-3 space-y-5">
          {visibleNavGroups.map((section) => (
            <div key={section.group}>
              <div className="px-2.5 mb-1.5 text-xs font-medium text-[#71717A]">
                {section.group}
              </div>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full h-9 flex items-center justify-between gap-2 px-2.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${isActive
                        ? "bg-[#18181B] text-[#FAFAFA] border border-white/[0.08]"
                        : "text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]/60 border border-transparent"
                        }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          size={16}
                          strokeWidth={1.6}
                          className={
                            isActive
                              ? "text-[#FE7733] flex-shrink-0"
                              : "text-[#71717A] flex-shrink-0"
                          }
                        />
                        <span className="truncate">{item.label}</span>
                      </span>

                      {typeof item.badge === "number" && (
                        <span className="flex items-center gap-1.5 flex-shrink-0">
                          {item.badgeAlert && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                          )}
                          <span
                            className={`text-xs font-mono tabular-nums ${item.badgeAlert
                              ? "text-[#F59E0B]"
                              : isActive
                                ? "text-[#A1A1AA]"
                                : "text-[#71717A]"
                              }`}
                          >
                            {item.badge}
                          </span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="p-3 border-t border-white/[0.07] space-y-2">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white hover:bg-white/[0.04] transition-colors"
        >
          <span>View Live Storefront</span>
          <ExternalLink size={13} />
        </a>

        <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#FE7733]/20 border border-[#FE7733]/35 text-[#FE7733] text-xs font-bold flex items-center justify-center flex-shrink-0 uppercase">
              {(session.user.email || "A")[0]}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-white truncate">
                {session.user.email}
              </div>
              <div className="text-[10px] text-[#B1FA63] font-mono">
                {isLocalMockSession
                  ? "Local Preview"
                  : viewerRole === "owner"
                  ? "Owner"
                  : viewerRole === "admin"
                  ? "Full Admin"
                  : "Staff"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSession(null);
              supabase.auth.signOut();
            }}
            title="Log Out"
            aria-label="Log Out"
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer flex-shrink-0"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex">
      {/* Desktop Fixed Vertical Left Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-[#111113] border-r border-white/[0.08] z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setSidebarOpen(false)}
          />
          <aside
            className="relative w-64 max-w-[85vw] bg-[#111113] border-r border-white/[0.08] h-full z-10"
            style={{
              paddingTop: "env(safe-area-inset-top, 0px)",
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
            }}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Right Main Workspace */}
      <div
        className="flex-1 lg:pl-60 min-w-0 flex flex-col min-h-screen"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        {/* Top Workspace Action Bar */}
        <header
          className="sticky top-0 z-20 bg-[#09090B]/95 backdrop-blur-md border-b border-white/[0.08]"
          style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        >
          <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden p-2 rounded-xl border border-white/10 bg-[#18181B] text-white cursor-pointer"
            >
              <Menu size={18} />
            </button>
            <h1 className="text-lg sm:text-xl font-bold text-white font-[Outfit] truncate">
              {activeNavItem.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playChaChingSound();
                if (session?.access_token) {
                  callAdminApi({ action: "test_pushover_chaching" })
                    .then((res) => {
                      if (res?.sent) {
                        showNotification("Cha-Ching played + iPhone push sent", "success");
                      } else {
                        showNotification("Cha-Ching sound enabled", "success");
                      }
                    })
                    .catch(() => {
                      showNotification("Cha-Ching sound enabled", "success");
                    });
                } else {
                  showNotification("Cha-Ching sound enabled", "success");
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-white/[0.08] rounded-lg bg-[#18181B] hover:bg-[#202024] text-[#A1A1AA] hover:text-[#FAFAFA] text-xs font-medium transition-colors cursor-pointer"
              title="Test and enable sale chime"
              aria-label="Test sale chime"
            >
              <Volume2 size={14} strokeWidth={1.6} />
              <span className="hidden sm:inline">Test sound</span>
            </button>

            <button
              type="button"
              onClick={fetchDashboardData}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-white/[0.08] rounded-lg bg-[#18181B] hover:bg-[#202024] text-[#A1A1AA] hover:text-[#FAFAFA] text-xs font-medium transition-colors cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw size={14} className={loading ? "animate-spin text-[#FE7733]" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSession(null);
                supabase.auth.signOut();
              }}
              className="inline-flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 px-3.5 py-2 rounded-xl text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Log Out</span>
            </button>
          </div>
          </div>
        </header>

        {/* Localhost 1-Click Session Notice */}
        {isLocalMockSession && (
          <div className="mx-4 sm:mx-8 mt-4 px-4 py-2.5 rounded-xl bg-[#B1FA63]/10 border border-[#B1FA63]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#B1FA63]">
              <ShieldCheck size={15} className="flex-shrink-0" />
              <span>
                <strong>Localhost UI preview mode:</strong>{" "}
                Public analytics loaded. Sign in with your verified Admin account to load and manage live Stripe promos, users, and AI wallets.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSession(null)}
              className="text-[#FAFAFA] bg-[#18181B] hover:bg-[#202024] border border-white/[0.12] px-3 py-1.5 rounded-lg font-medium text-xs self-start sm:self-auto whitespace-nowrap flex-shrink-0 transition-colors cursor-pointer"
            >
              Sign in live
            </button>
          </div>
        )}

        {/* Toast Notifications */}
        {notification.text && (
          <div
            style={{ bottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
            className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl  border  flex items-center gap-2 text-sm transition-colors duration-300 ${notification.type === "error"
              ? "bg-red-500/20 border-red-500/30 text-red-300"
              : "bg-green-500/20 border-green-500/30 text-green-300"
              }`}
          >
            <CheckCircle2 size={16} />
            <span>{notification.text}</span>
          </div>
        )}

        {/* Global Low-Balance Recraft API Alert Banner */}
        {recraftStatus?.ok && recraftStatus?.needsRecharge && (
          <div
            className={`mx-4 sm:mx-8 mt-4 px-4 py-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${recraftStatus.status === "empty" || recraftStatus.status === "critical"
              ? "bg-red-500/15 border-red-500/35 text-red-200"
              : "bg-amber-500/15 border-amber-500/35 text-amber-200"
              }`}
          >
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertTriangle size={16} className="flex-shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>
                  {recraftStatus.status === "empty"
                    ? "Recraft API exhausted"
                    : recraftStatus.status === "critical"
                      ? "Recraft API critical balance"
                      : "Recraft API Balance Running Low:"}
                </strong>{" "}
                ${Number(recraftStatus.balanceUsd || 0).toFixed(2)} remaining (
                {Number(recraftStatus.creditsUnits || 0).toLocaleString()} units · ~
                {Number(recraftStatus.estimatedImagesRemaining || 0).toLocaleString()} images left on{" "}
                <code className="font-mono">{recraftStatus.model || "recraftv4_1_flash_v2"}</code>
                ).
              </span>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto flex-shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("ai_wallet")}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-[11px] cursor-pointer"
              >
                View Usage
              </button>
              <a
                href={recraftStatus.rechargeUrl || "https://www.recraft.ai/profile/api"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FE7733] hover:bg-[#E86522] text-[#09090B] font-bold text-[11px]"
              >
                <span>Recharge Recraft</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {/* ========================================== */}
          {/* 1. OVERVIEW TAB (WITH LIVE ACTIVITY FEED) */}
          {/* ========================================== */}
          {activeTab === "overview" && (
            <div className="space-y-8">
              {/* Top Quick KPI Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                  <span className="text-xs font-medium text-[#71717A]">
                    Registered users
                  </span>
                  <h3 className="text-3xl font-medium text-[#FAFAFA] tabular-nums mt-2">
                    {totalUsersCount}
                  </h3>
                  <p className="text-xs text-[#A1A1AA] tabular-nums mt-1.5">
                    {activeSubsCount} active Pro / Trial · ${currentMRR} MRR
                  </p>
                </div>

                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                  <span className="text-xs font-medium text-[#71717A]">
                    AI credits balance
                  </span>
                  <h3 className="text-3xl font-medium text-[#FAFAFA] tabular-nums mt-2">
                    {aiSummary.totalBalance}
                  </h3>
                  <p className="text-xs text-[#A1A1AA] tabular-nums mt-1.5">
                    {aiSummary.totalUsed} consumed · {aiSummary.activeWallets} wallets
                  </p>
                </div>

                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                  <span className="text-xs font-medium text-[#71717A]">
                    Support inbox
                  </span>
                  <h3 className="text-3xl font-medium text-[#FAFAFA] tabular-nums mt-2">
                    {totalMessagesCount}
                  </h3>
                  <p className={`text-xs tabular-nums mt-1.5 ${unreadMessagesCount > 0 ? "text-[#F59E0B]" : "text-[#A1A1AA]"}`}>
                    {unreadMessagesCount} unread inquiries
                  </p>
                </div>

                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                  <span className="text-xs font-medium text-[#71717A]">
                    Supabase size
                  </span>
                  <h3 className="text-3xl font-medium text-[#FAFAFA] tabular-nums mt-2">
                    {(stats.dbSize / (1024 * 1024)).toFixed(2)} MB
                  </h3>
                  <div className="w-full bg-[#18181B] h-1.5 rounded-full mt-3 overflow-hidden">
                    <div
                      className="bg-[#B1FA63] h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (stats.dbSize / (500 * 1024 * 1024)) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#71717A] tabular-nums mt-1.5">Limit 500 MB</p>
                </div>
              </div>

              {/* Compact Recraft V4.1 Flash V2 API Balance Strip */}
              {recraftStatus && (
                <div
                  className={`rounded-xl border px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 ${!recraftStatus.ok
                    ? "bg-white/[0.03] border-white/10"
                    : recraftStatus.status === "empty" || recraftStatus.status === "critical"
                      ? "bg-red-500/10 border-red-500/30"
                      : recraftStatus.status === "low"
                        ? "bg-amber-500/10 border-amber-500/30"
                        : "bg-white/[0.03] border-white/10"
                    }`}
                >
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] tracking-wider border ${!recraftStatus.ok
                        ? "bg-white/5 text-gray-400 border-white/10"
                        : recraftStatus.status === "empty" || recraftStatus.status === "critical"
                          ? "bg-red-500/20 text-red-300 border-red-500/40"
                          : recraftStatus.status === "low"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : "bg-[#B1FA63]/15 text-[#B1FA63] border-[#B1FA63]/35"
                        }`}
                    >
                      {!recraftStatus.ok ? "Offline" : recraftStatus.status}
                    </span>
                    <span className="font-bold text-white font-[Outfit] text-sm">
                      Recraft V4.1 Flash V2
                    </span>
                    {recraftStatus.ok ? (
                      <>
                        <span className="font-mono text-white font-bold">
                          ${Number(recraftStatus.balanceUsd || 0).toFixed(2)}
                        </span>
                        <span className="text-gray-400 font-mono">
                          {Number(recraftStatus.creditsUnits || 0).toLocaleString()} units
                        </span>
                        <span className="text-gray-400">
                          ~{Number(recraftStatus.estimatedImagesRemaining || 0).toLocaleString()} images left
                        </span>
                        <span className="text-gray-500">·</span>
                        <span className="text-gray-400 font-mono">
                          {recraftStatus.generations7d || 0} gen (7d)
                        </span>
                      </>
                    ) : (
                      <span className="text-gray-400">{recraftStatus.error || "Unable to fetch balance"}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab("ai_wallet")}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer"
                    >
                      AI Wallet →
                    </button>
                    <a
                      href={recraftStatus.rechargeUrl || "https://www.recraft.ai/profile/api"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FE7733]/15 hover:bg-[#FE7733]/25 border border-[#FE7733]/35 text-xs font-semibold text-[#FE7733]"
                    >
                      <span>Recharge</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              )}

              {/* Users at risk */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-4 border-b border-white/[0.08]">
                  <div>
                    <h3 className="text-base font-medium text-[#FAFAFA]">
                      Users at risk
                    </h3>
                    <p className="text-xs text-[#71717A] mt-0.5">
                      Retention signals computed from account and activity logs
                    </p>
                  </div>
                  <div className="text-xs text-[#71717A]">
                    Select a signal to filter directory
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setRiskFilter("never_returned");
                      setActiveTab("subscriptions");
                    }}
                    className="text-left p-5 rounded-lg border bg-[#18181B]/60 border-white/[0.08] hover:bg-[#18181B] hover:border-white/[0.14] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-[#A1A1AA] mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] flex-shrink-0" />
                      <span>Signed up, never returned</span>
                    </div>
                    <div className="text-3xl font-medium text-[#FAFAFA] tabular-nums">
                      {neverReturnedUsers.length}
                    </div>
                    <p className="text-xs text-[#71717A] mt-1.5 leading-snug">
                      No activity after first 24 hours
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRiskFilter("never_activated");
                      setActiveTab("subscriptions");
                    }}
                    className="text-left p-5 rounded-lg border bg-[#18181B]/60 border-white/[0.08] hover:bg-[#18181B] hover:border-white/[0.14] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-[#A1A1AA] mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] flex-shrink-0" />
                      <span>Registered, never activated</span>
                    </div>
                    <div className="text-3xl font-medium text-[#FAFAFA] tabular-nums">
                      {neverActivatedUsers.length}
                    </div>
                    <p className="text-xs text-[#71717A] mt-1.5 leading-snug">
                      No calculator, AI, or project usage
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRiskFilter("inactive_pro");
                      setActiveTab("subscriptions");
                    }}
                    className="text-left p-5 rounded-lg border bg-[#18181B]/60 border-white/[0.08] hover:bg-[#18181B] hover:border-white/[0.14] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-[#A1A1AA] mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D] flex-shrink-0" />
                      <span>Inactive Pro (14+ days)</span>
                    </div>
                    <div className="text-3xl font-medium text-[#FAFAFA] tabular-nums">
                      {inactiveProUsers.length}
                    </div>
                    <p className="text-xs text-[#E5484D] font-medium tabular-nums mt-1.5">
                      ${inactiveProMRR} MRR at churn risk
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRiskFilter("highly_active");
                      setActiveTab("subscriptions");
                    }}
                    className="text-left p-5 rounded-lg border bg-[#18181B]/60 border-white/[0.08] hover:bg-[#18181B] hover:border-white/[0.14] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-[#A1A1AA] mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B1FA63] flex-shrink-0" />
                      <span>Highly active users</span>
                    </div>
                    <div className="text-3xl font-medium text-[#FAFAFA] tabular-nums">
                      {highlyActiveUsers.length}
                    </div>
                    <p className="text-xs text-[#71717A] mt-1.5 leading-snug">
                      Multi-day workflow or AI usage
                    </p>
                  </button>
                </div>
              </div>

              {/* Activity feed & revenue snapshot */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                {/* Live Recent Activity Feed (3 cols) */}
                <div className="lg:col-span-3 bg-[#111113] border border-white/[0.08] rounded-xl p-6 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B1FA63] flex-shrink-0" />
                      <div>
                        <h3 className="text-sm font-medium text-[#FAFAFA]">
                          Live activity feed
                        </h3>
                        <p className="text-xs text-[#71717A]">
                          Recent storefront and product events from Supabase Realtime
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#71717A]">
                      Latest {Math.min(18, analyticsEvents.length)}
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {analyticsEvents.slice(0, 18).map((ev, idx) => {
                      const info = describeActivityEvent(ev);
                      const utmSource = ev.metadata?.utm_source;
                      return (
                        <div
                          key={ev.id || `${ev.created_at}-${idx}`}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05] hover:bg-white/[0.04] transition-colors text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold uppercase whitespace-nowrap ${info.color}`}
                            >
                              {info.badge}
                            </span>
                            <span className="text-gray-200 font-mono truncate">{info.detail}</span>
                            {utmSource && (
                              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 text-[10px] font-mono">
                                utm:{utmSource}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-gray-500 whitespace-nowrap flex-shrink-0">
                            {formatRelativeTime(ev.created_at)}
                          </span>
                        </div>
                      );
                    })}

                    {analyticsEvents.length === 0 && (
                      <div className="py-12 text-center text-gray-500 text-xs">
                        No recent telemetry events recorded yet.
                      </div>
                    )}
                  </div>
                </div>

                {/* Subscriptions & Storage Snapshot (2 cols) */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <h3 className="text-sm font-medium text-[#FAFAFA]">
                        Revenue snapshot
                      </h3>
                      <div className="flex items-center gap-1 bg-[#18181B] border border-white/10 p-0.5 rounded-lg text-[10px]">
                        {["7d", "30d", "all"].map((tf) => (
                          <button
                            key={tf}
                            type="button"
                            onClick={() => setSubDateFilter(tf)}
                            className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${subDateFilter === tf
                              ? "bg-[#FE7733] text-white"
                              : "text-gray-400 hover:text-white"
                              }`}
                          >
                            {tf.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                        <span className="text-gray-400">Free Users</span>
                        <div className="text-xl font-bold text-white mt-1">{freeUsersCount}</div>
                      </div>
                      <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                        <span className="text-gray-400">Pro / Trial</span>
                        <div className="text-xl font-bold text-[#FE7733] mt-1">{proUsersCount}</div>
                      </div>
                      <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                        <span className="text-gray-400">New Upgrades</span>
                        <div className="text-xl font-bold text-blue-400 mt-1">
                          {periodNewUpgrades}
                        </div>
                      </div>
                      <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                        <span className="text-gray-400">Current MRR</span>
                        <div className="text-xl font-bold text-[#B1FA63] mt-1">${currentMRR}</div>
                      </div>
                    </div>
                  </div>

                  {/* Table Storage Breakdown */}
                  <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6">
                    <h3 className="text-sm font-bold text-white font-[Outfit] mb-3">
                      PostgreSQL Table Storage
                    </h3>
                    <div className="space-y-2">
                      {Object.entries(stats.tableSizes || {})
                        .slice(0, 6)
                        .map(([tbl, bytes]) => (
                          <div
                            key={tbl}
                            className="flex justify-between items-center bg-[#18181B]/50 border border-white/[0.08] px-3 py-2 rounded-xl text-xs"
                          >
                            <span className="font-mono text-gray-200 truncate">{tbl}</span>
                            <span className="font-mono text-gray-500">
                              {(bytes / 1024).toFixed(1)} KB
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* 2. SUBSCRIPTIONS DIRECTORY (SEARCH + CSV + OVERRIDE) */}
          {/* ========================================== */}
          {activeTab === "subscriptions" && (
            <div className="space-y-6">
              {/* Revenue Metrics Header */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/5 pb-4">
                  <div>
                    <h3 className="text-base font-medium text-[#FAFAFA]">
                      Customers &amp; subscriptions
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Joined Auth + Billing + AI Wallet directory with manual VIP overrides &amp;
                      Meta Ads CSV export
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportUsersCsv(filteredUsersList)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#B1FA63]/15 hover:bg-[#B1FA63]/25 border border-[#B1FA63]/35 text-[#B1FA63] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Download size={14} />
                      <span>
                        Export CSV (
                        {riskFilter === "all"
                          ? paginations.users.totalCount || filteredUsersList.length
                          : filteredUsersList.length}
                        )
                      </span>
                    </button>

                    <div className="flex items-center gap-1 bg-dark-900 border border-white/10 p-1 rounded-xl text-xs">
                      {[
                        { id: "7d", label: "7d" },
                        { id: "30d", label: "30d" },
                        { id: "90d", label: "90d" },
                        { id: "all", label: "All" },
                      ].map((tf) => (
                        <button
                          key={tf.id}
                          type="button"
                          onClick={() => setSubDateFilter(tf.id)}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${subDateFilter === tf.id
                            ? "bg-accent-500 text-white font-semibold"
                            : "text-gray-400 hover:text-white"
                            }`}
                        >
                          {tf.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                  <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                    <span className="text-[11px] text-gray-400">Total Users</span>
                    <div className="text-2xl font-bold text-white mt-1">{totalUsersCount}</div>
                  </div>
                  <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                    <span className="text-[11px] text-gray-400">Free Tier</span>
                    <div className="text-2xl font-bold text-gray-200 mt-1">{freeUsersCount}</div>
                  </div>
                  <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                    <span className="text-[11px] text-gray-400">Active / Pro</span>
                    <div className="text-2xl font-bold text-[#FE7733] mt-1">
                      {activeSubsCountFull}
                    </div>
                  </div>
                  <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                    <span className="text-[11px] text-gray-400">Current MRR</span>
                    <div className="text-2xl font-bold text-[#B1FA63] mt-1">${currentMRR}</div>
                  </div>
                  <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                    <span className="text-[11px] text-gray-400">
                      Cancellations ({subDateFilter})
                    </span>
                    <div className="text-2xl font-bold text-red-400 mt-1">
                      {periodCancellations}
                    </div>
                  </div>
                  <div className="bg-[#18181B]/50 border border-white/[0.08] p-3.5 rounded-xl">
                    <span className="text-[11px] text-gray-400">Past Due ({subDateFilter})</span>
                    <div className="text-2xl font-bold text-amber-400 mt-1">
                      {periodFailedPayments}
                    </div>
                  </div>
                </div>
              </div>

              {/* Users Directory Table */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 overflow-hidden space-y-5">
                {/* Search + Plan Filter + Risk Filter Bar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/5 pb-4">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500"
                    />
                    <input
                      type="text"
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      placeholder="Search email, user UUID, or Stripe cus_..."
                      className="w-full bg-[#18181B] border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-[#FE7733]"
                    />
                  </div>

                  {/* Plan Filter Pills */}
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {[
                      { id: "all", label: "All Plans" },
                      { id: "pro", label: "Pro" },
                      { id: "trialing", label: "Trialing" },
                      { id: "starter", label: "Starter" },
                      { id: "free", label: "Free" },
                    ].map((pf) => (
                      <button
                        key={pf.id}
                        type="button"
                        onClick={() => setPlanFilter(pf.id)}
                        className={`px-3 py-1.5 rounded-xl font-semibold border transition-colors cursor-pointer ${planFilter === pf.id
                          ? "bg-[#FE7733]/20 border-[#FE7733]/50 text-white"
                          : "bg-white/[0.02] border-white/5 text-gray-400 hover:text-white"
                          }`}
                      >
                        {pf.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Retention Signal Filter Pills */}
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {[
                    { id: "all", label: `All signals (${usersList.length})` },
                    {
                      id: "never_returned",
                      label: `Never returned (${neverReturnedUsers.length})`,
                    },
                    {
                      id: "never_activated",
                      label: `Never activated (${neverActivatedUsers.length})`,
                    },
                    { id: "inactive_pro", label: `Inactive Pro (${inactiveProUsers.length})` },
                    {
                      id: "highly_active",
                      label: `Highly active (${highlyActiveUsers.length})`,
                    },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setRiskFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${riskFilter === f.id
                        ? "bg-white/15 border-white/30 text-white"
                        : "bg-white/[0.02] border-white/5 text-gray-400 hover:text-white"
                        }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                        <th className="py-3 px-3">User Email</th>
                        <th className="py-3 px-3">Plan</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3 text-center">AI Wallet</th>
                        <th className="py-3 px-3">Joined</th>
                        <th className="py-3 px-3">Period End</th>
                        <th className="py-3 px-3 text-center">MRR</th>
                        <th className="py-3 px-3 text-center">Last Active</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsersList.map((user) => {
                        const activityStats = getUserActivityInfo(user);
                        const userMRR = getUserMRR(user);
                        const planLabel =
                          user.subscription_price_id === "price_1TuaQPGNkz6GTxuMEEjO6kny"
                            ? "PRO"
                            : (user.plan || "free").toUpperCase();
                        const statusLabel = (user.subscription_status || "free").toUpperCase();

                        return (
                          <tr
                            key={user.user_id}
                            className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"
                          >
                            <td className="py-3.5 px-3">
                              <div className="font-semibold text-white">
                                {user.email || "No Email"}
                              </div>
                              <div className="text-[10px] text-gray-500 font-mono">
                                {String(user.user_id || "").slice(0, 8)}…
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-mono font-bold text-gray-200">
                              {planLabel}
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${user.subscription_status === "active"
                                  ? "bg-green-500/15 text-green-400 border border-green-500/25"
                                  : user.subscription_status === "trialing"
                                    ? "bg-blue-500/15 text-blue-300 border border-blue-500/25"
                                    : user.subscription_status === "past_due"
                                      ? "bg-yellow-500/15 text-yellow-400 border border-yellow-500/25"
                                      : "bg-white/[0.05] text-gray-400 border border-white/10"
                                  }`}
                              >
                                {statusLabel}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-center">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#B1FA63]/10 border border-[#B1FA63]/20 text-[#B1FA63] font-mono font-bold">
                                {user.ai_balance ?? 0} cr
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-gray-400 font-mono">
                              {user.created_at
                                ? new Date(user.created_at).toLocaleDateString()
                                : "—"}
                            </td>
                            <td className="py-3.5 px-3 text-gray-400 font-mono">
                              {user.current_period_end
                                ? new Date(user.current_period_end).toLocaleDateString()
                                : "—"}
                            </td>
                            <td className="py-3.5 px-3 text-center font-bold text-amber-400 font-mono">
                              ${userMRR}/mo
                            </td>
                            <td className="py-3.5 px-3 text-center text-gray-400 font-mono">
                              {formatRelativeTime(activityStats.lastActiveMs)}
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              {viewerRole === "staff" ? (
                                <span className="text-[11px] font-mono text-[#71717A]">
                                  Read-only
                                </span>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setManagedUser(user);
                                      setModalCredits(50);
                                      setModalCreditNote("");
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-white font-semibold text-[11px] cursor-pointer"
                                  >
                                    Manage
                                  </button>
                                  {user.stripe_customer_id && (
                                    <a
                                      href={getStripePortalLink(user.stripe_customer_id)}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="px-2 py-1 rounded-lg bg-[#FE7733]/15 text-[#FE7733] hover:bg-[#FE7733]/25 font-semibold text-[11px]"
                                    >
                                      Stripe
                                    </a>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}

                      {filteredUsersList.length === 0 && (
                        <tr>
                          <td colSpan="9" className="py-12 text-center text-gray-400 font-medium">
                            {isLocalMockSession
                              ? "Sign in with your real Admin Email or Google account to load all registered users."
                              : "No users match the current search and filter"}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {renderPaginationControls("users", paginations.users, (nextPage) =>
                  fetchAdminSectionPage("users", {
                    page: String(nextPage),
                    pageSize: String(paginations.users.pageSize || 50),
                    plan: planFilter,
                    search: userSearchQuery.trim(),
                  })
                )}
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* 3. INQUIRIES TAB (WITH 1-CLICK EMAIL REPLY) */}
          {/* ========================================== */}
          {activeTab === "messages" && (
            <div className="space-y-6">
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6">
                <h3 className="text-lg font-bold text-white font-[Outfit] mb-4">
                  Support &amp; Request Inquiries
                </h3>

                <div className="space-y-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`border p-5 rounded-xl  transition-colors ${msg.status === "unread"
                        ? "bg-accent-500/[0.03] border-accent-500/25"
                        : "bg-white/[0.01] border-white/5 opacity-80"
                        }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                        <div>
                          <span className="text-xs text-gray-500">
                            {new Date(msg.created_at).toLocaleString()}
                          </span>
                          <h4 className="text-sm font-bold text-white mt-0.5">
                            {msg.name} ({msg.email})
                          </h4>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {msg.email && (
                            <a
                              href={buildMailtoReplyLink(msg)}
                              onClick={() => {
                                if (msg.status === "unread") {
                                  handleMarkMessageRead(msg.id, "read");
                                }
                              }}
                              className="inline-flex items-center gap-1.5 bg-[#B1FA63]/15 hover:bg-[#B1FA63]/25 px-3 py-1 rounded-lg text-[11px] font-bold text-[#B1FA63] border border-[#B1FA63]/30 transition-colors"
                            >
                              <Reply size={12} />
                              <span>Reply via Email</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              handleMarkMessageRead(
                                msg.id,
                                msg.status === "unread" ? "read" : "unread"
                              )
                            }
                            className="bg-white/5 hover:bg-white/10 px-3 py-1 rounded-lg text-[11px] font-semibold text-white border border-white/10 transition-colors cursor-pointer"
                          >
                            Mark as {msg.status === "unread" ? "Read" : "Unread"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg.id)}
                            className="bg-red-500/10 hover:bg-red-500/20 px-3 py-1 rounded-lg text-[11px] font-semibold text-red-400 border border-red-500/15 transition-colors cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-gray-300 leading-relaxed whitespace-pre-wrap">
                        {msg.message}
                      </p>
                    </div>
                  ))}
                  {messages.length === 0 && (
                    <div className="py-12 text-center text-gray-500">
                      Your support inbox is empty.
                    </div>
                  )}
                </div>

                {renderPaginationControls("messages", paginations.messages, (nextPage) =>
                  fetchAdminSectionPage("messages", {
                    page: String(nextPage),
                    pageSize: String(paginations.messages.pageSize || 25),
                  })
                )}
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* 4. AI CREDITS & WALLET TAB (NEW FEATURE #1) */}
          {/* ========================================== */}
          {activeTab === "ai_wallet" && (
            <div className="space-y-8">
              {/* AI Economics KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                  <span className="text-xs font-semibold text-gray-500 font-medium">
                    Total Purchased / Gifted
                  </span>
                  <div className="text-3xl font-semibold tabular-nums text-white font-[Outfit] mt-1.5">
                    {aiSummary.totalPurchased} <span className="text-sm text-gray-400">cr</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Across {aiSummary.activeWallets} active AI wallets
                  </p>
                </div>

                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                  <span className="text-xs font-semibold text-gray-500 font-medium">
                    Total Credits Consumed
                  </span>
                  <div className="text-3xl font-semibold tabular-nums text-[#FE7733] font-[Outfit] mt-1.5">
                    {aiSummary.totalUsed} <span className="text-sm text-gray-400">cr</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Est. Recraft API cost: ~${(aiSummary.totalUsed * 0.007).toFixed(2)} USD (V4.1 Flash V2)
                  </p>
                </div>

                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                  <span className="text-xs font-semibold text-gray-500 font-medium">
                    Remaining Wallet Balance
                  </span>
                  <div className="text-3xl font-semibold tabular-nums text-[#B1FA63] font-[Outfit] mt-1.5">
                    {aiSummary.totalBalance} <span className="text-sm text-gray-400">cr</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">Never-expiring user balance pool</p>
                </div>

                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                  <span className="text-xs font-semibold text-gray-500 font-medium">
                    Live Recharge Packs
                  </span>
                  <div className="text-lg font-bold text-white font-[Outfit] mt-2">
                    $10 · $25 · $50
                  </div>
                  <p className="text-[11px] text-emerald-400 mt-1.5 font-mono">
                    100 cr / 300 cr / 700 cr (~80% gross margin)
                  </p>
                </div>
              </div>

              {/* Recraft V4.1 Flash V2 — Live API Usage & Recharge Alerts */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/5 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Zap size={18} className="text-[#FE7733]" />
                      <h3 className="text-lg font-bold text-white font-[Outfit]">
                        Recraft V4.1 Flash V2 — Live API Usage &amp; Alerts
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-mono text-gray-300">
                        {recraftStatus?.model || "recraftv4_1_flash_v2"}
                      </span>
                      {recraftStatus && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-medium border ${!recraftStatus.ok
                            ? "bg-white/5 text-gray-400 border-white/10"
                            : recraftStatus.status === "empty" || recraftStatus.status === "critical"
                              ? "bg-red-500/20 text-red-300 border-red-500/40"
                              : recraftStatus.status === "low"
                                ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                : "bg-[#B1FA63]/15 text-[#B1FA63] border-[#B1FA63]/35"
                            }`}
                        >
                          {!recraftStatus.ok ? "Unavailable" : recraftStatus.status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400">
                      {recraftStatus?.accountEmail
                        ? `Connected account: ${recraftStatus.accountEmail} · $0.007 / image (7 units)`
                        : "Live prepaid API unit monitor ($0.007 / image · 7 units on Recraft V4.1 Flash V2)"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={recraftRefreshing}
                      onClick={handleRefreshRecraftUsage}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw size={13} className={recraftRefreshing ? "animate-spin text-[#FE7733]" : ""} />
                      <span>{recraftRefreshing ? "Checking..." : "Refresh Balance"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={recraftAlertBusy}
                      onClick={handleSendTestRecraftAlert}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                    >
                      <Bell size={13} className="text-[#B1FA63]" />
                      <span>{recraftAlertBusy ? "Sending..." : "Send Test Alert"}</span>
                    </button>
                    <a
                      href={recraftStatus?.rechargeUrl || "https://www.recraft.ai/profile/api"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FE7733] hover:bg-[#E86522] text-[#09090B] text-xs font-bold"
                    >
                      <span>Recharge Recraft</span>
                      <ExternalLink size={13} />
                    </a>
                  </div>
                </div>

                {recraftStatus?.ok ? (
                  <>
                    {/* Capacity Progress Bar */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2.5">
                          <span className="text-3xl font-semibold tabular-nums text-white font-[Outfit]">
                            ${Number(recraftStatus.balanceUsd || 0).toFixed(2)}
                          </span>
                          <span className="text-xs font-mono text-gray-400">
                            {Number(recraftStatus.creditsUnits || 0).toLocaleString()} API units
                          </span>
                        </div>
                        <span className="text-xs text-gray-400 font-mono">
                          Scale ref: $10.00 (10,000 units)
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-colors duration-300 ${recraftStatus.status === "empty" || recraftStatus.status === "critical"
                            ? "bg-red-500"
                            : recraftStatus.status === "low"
                              ? "bg-amber-400"
                              : "bg-[#B1FA63]"
                            }`}
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(
                                recraftStatus.creditsUnits > 0 ? 2 : 0,
                                (Number(recraftStatus.creditsUnits || 0) / 10000) * 100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Usage & Burn Rate Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-xl p-3.5">
                        <div className="text-[10px] font-medium text-gray-500 font-semibold">
                          Est. Images Left
                        </div>
                        <div className="text-xl font-semibold tabular-nums text-[#B1FA63] font-[Outfit] mt-1">
                          ~{Number(recraftStatus.estimatedImagesRemaining || 0).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-gray-500 mt-0.5 font-mono">at 7 units/img</div>
                      </div>

                      <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-xl p-3.5">
                        <div className="text-[10px] font-medium text-gray-500 font-semibold">
                          24h Usage
                        </div>
                        <div className="text-xl font-semibold tabular-nums text-white font-[Outfit] mt-1">
                          {recraftStatus.generations24h || 0}
                        </div>
                        <div className="text-[10px] text-gray-400 mt-0.5 font-mono">
                          ~${Number(recraftStatus.spentUsd24h || 0).toFixed(2)}
                        </div>
                      </div>

                      <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-xl p-3.5">
                        <div className="text-[10px] font-medium text-gray-500 font-semibold">
                          7d Usage
                        </div>
                        <div className="text-xl font-semibold tabular-nums text-white font-[Outfit] mt-1">
                          {recraftStatus.generations7d || 0}
                        </div>
                        <div className="text-[10px] text-gray-400 mt-0.5 font-mono">
                          ~${Number(recraftStatus.spentUsd7d || 0).toFixed(2)}
                        </div>
                      </div>

                      <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-xl p-3.5">
                        <div className="text-[10px] font-medium text-gray-500 font-semibold">
                          30d Usage
                        </div>
                        <div className="text-xl font-semibold tabular-nums text-white font-[Outfit] mt-1">
                          {recraftStatus.generations30d || 0}
                        </div>
                        <div className="text-[10px] text-gray-400 mt-0.5 font-mono">
                          ~${Number(recraftStatus.spentUsd30d || 0).toFixed(2)}
                        </div>
                      </div>

                      <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-xl p-3.5 col-span-2 sm:col-span-1">
                        <div className="text-[10px] font-medium text-gray-500 font-semibold">
                          Est. Runway
                        </div>
                        <div className="text-xl font-semibold tabular-nums text-white font-[Outfit] mt-1">
                          {typeof recraftStatus.estimatedDaysRemaining === "number"
                            ? `${recraftStatus.estimatedDaysRemaining}d`
                            : "—"}
                        </div>
                        <div className="text-[10px] text-gray-500 mt-0.5 font-mono">
                          {recraftStatus.avgDailyGenerations7d || 0}/day avg
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl bg-[#18181B]/60 border border-white/[0.08] p-4 text-xs text-gray-400">
                    {isLocalMockSession
                      ? "Sign in with your real Admin account to inspect the live Recraft V4.1 Flash V2 API balance and usage."
                      : recraftStatus?.error || "Click Refresh Balance to fetch live Recraft API usage."}
                  </div>
                )}

                {/* Automatic Alert Rules Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-white/5 text-[11px] text-gray-400">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      <strong className="text-amber-400">Low ≤ ${(Number(recraftStatus?.warnUnits ?? 2000) / 1000).toFixed(2)}</strong>
                      {" · "}
                      <strong className="text-red-400">Critical ≤ ${(Number(recraftStatus?.criticalUnits ?? 500) / 1000).toFixed(2)}</strong>
                    </span>
                    <span>
                      → Email alerts to{" "}
                      <code className="text-gray-200 font-mono">
                        {recraftStatus?.alertRecipient || "anouarkharbache@gmail.com"}
                      </code>{" "}
                      (12h cooldown)
                    </span>
                  </div>
                  <div className="font-mono text-gray-500">
                    Last alert:{" "}
                    {recraftStatus?.lastAlertSentAt
                      ? formatRelativeTime(recraftStatus.lastAlertSentAt)
                      : "None yet"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* + Gift AI Credits Form */}
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 h-fit space-y-4">
                  <div className="flex items-center gap-2">
                    <Gift size={18} className="text-[#B1FA63]" />
                    <h3 className="text-lg font-bold text-white font-[Outfit]">
                      Gift AI Credits
                    </h3>
                  </div>
                  <p className="text-xs text-gray-400">
                    Instantly grant bonus AI Studio vector credits to any user via atomic{" "}
                    <code className="text-gray-300">add_ai_credits</code> ledger RPC.
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Select User</label>
                      <select
                        value={giftTargetUserId}
                        onChange={(e) => setGiftTargetUserId(e.target.value)}
                        className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#FE7733]"
                      >
                        <option value="">— Choose registered user —</option>
                        {usersList.map((u) => (
                          <option key={u.user_id} value={u.user_id}>
                            {u.email} ({u.ai_balance ?? 0} cr)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-gray-400 mb-1">
                        Credits Amount (+1 to +10,000)
                      </label>
                      <div className="grid grid-cols-4 gap-1.5 mb-2">
                        {[25, 50, 100, 300].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setGiftAmount(preset)}
                            className={`py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer ${Number(giftAmount) === preset
                              ? "bg-[#B1FA63]/20 border-[#B1FA63]/50 text-[#B1FA63]"
                              : "bg-white/[0.03] border-white/10 text-gray-300 hover:text-white"
                              }`}
                          >
                            +{preset}
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={giftAmount}
                        onChange={(e) => setGiftAmount(Number(e.target.value))}
                        className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#FE7733]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-gray-400 mb-1">
                        Ledger Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={giftNote}
                        onChange={(e) => setGiftNote(e.target.value)}
                        placeholder="e.g. VIP Creator Bonus / Support Gift"
                        className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-[#FE7733]"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={actionBusy || !giftTargetUserId}
                      onClick={() => handleGiftCredits(giftTargetUserId, giftAmount, giftNote)}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#B1FA63] hover:bg-[#A0EB52] disabled:opacity-50 text-[#09090B] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Gift size={14} />
                      <span>{actionBusy ? "Granting Credits..." : `Grant +${giftAmount} Credits`}</span>
                    </button>
                  </div>
                </div>

                {/* Recent AI Credit Ledger Table */}
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 lg:col-span-2 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-white font-[Outfit]">
                        Recent AI Credit Transactions Ledger
                      </h3>
                      {(aiSummary.manualReviewCount > 0 || aiSummary.inflightDebitedCount > 0) && (
                        <p className="text-[11px] text-amber-400 font-mono mt-0.5">
                          Gate 1 Monitor: {aiSummary.inflightDebitedCount || 0} in-flight ·{" "}
                          {aiSummary.manualReviewCount || 0} manual review
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleRunAiCreditRecovery}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer"
                    >
                      {actionBusy ? "Running Sweep..." : "Sweep Stale AI Leases"}
                    </button>
                  </div>
                  <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                          <th className="py-2.5 px-3">Time</th>
                          <th className="py-2.5 px-3">User</th>
                          <th className="py-2.5 px-3 text-center">Delta</th>
                          <th className="py-2.5 px-3 text-center">Balance After</th>
                          <th className="py-2.5 px-3">Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {aiTransactions.map((tx) => {
                          const isPositive = Number(tx.amount) > 0;
                          return (
                            <tr
                              key={tx.id}
                              className="border-b border-white/5 hover:bg-white/[0.02]"
                            >
                              <td className="py-3 px-3 font-mono text-gray-500 whitespace-nowrap">
                                {formatRelativeTime(tx.created_at)}
                              </td>
                              <td className="py-3 px-3 text-white font-medium truncate max-w-[180px]">
                                {tx.user_email}
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-bold">
                                <span
                                  className={
                                    isPositive ? "text-[#B1FA63]" : "text-[#FE7733]"
                                  }
                                >
                                  {isPositive ? `+${tx.amount}` : tx.amount}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center font-mono text-gray-300">
                                {tx.balance_after} cr
                              </td>
                              <td className="py-3 px-3 text-gray-400 truncate max-w-[220px]">
                                {tx.description || tx.type || "—"}
                              </td>
                            </tr>
                          );
                        })}

                        {aiTransactions.length === 0 && (
                          <tr>
                            <td colSpan="5" className="py-10 text-center text-gray-500">
                              {isLocalMockSession
                                ? "Sign in with your real Admin account to view live AI Credit ledger."
                                : "No AI credit transactions recorded yet."}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {renderPaginationControls("transactions", paginations.transactions, (nextPage) =>
                    fetchAdminSectionPage("transactions", {
                      page: String(nextPage),
                      pageSize: String(paginations.transactions.pageSize || 30),
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* 5. DISCOUNTS & PROMO CODES TAB (NEW FEATURE #3) */}
          {/* ========================================== */}
          {activeTab === "discounts" && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Create Stripe Promotion Code */}
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 h-fit">
                  <div className="flex items-center gap-2 mb-2">
                    <Tag size={18} className="text-[#FE7733]" />
                    <h3 className="text-lg font-bold text-white font-[Outfit]">
                      Create Stripe Promo Code
                    </h3>
                  </div>
                  <p className="text-xs text-gray-400 mb-5">
                    Creates a live Stripe Coupon &amp; Promotion Code immediately accepted on{" "}
                    <code className="text-gray-300">0Machine</code> Checkout.
                  </p>

                  <form onSubmit={handleCreatePromo} className="space-y-4">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">
                        Customer Code (Uppercase)
                      </label>
                      <input
                        type="text"
                        value={promoForm.code}
                        onChange={(e) =>
                          setPromoForm({
                            ...promoForm,
                            code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                          })
                        }
                        placeholder="e.g. META30 or XTOOLVIP"
                        maxLength={24}
                        className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono uppercase focus:outline-none focus:border-[#FE7733]"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">Discount Type</label>
                        <select
                          value={promoForm.discountType}
                          onChange={(e) =>
                            setPromoForm({ ...promoForm, discountType: e.target.value })
                          }
                          className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FE7733]"
                        >
                          <option value="percent">% Percent Off</option>
                          <option value="amount">$ Fixed USD Off</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs text-gray-400 mb-1">
                          {promoForm.discountType === "percent" ? "Percent (%)" : "Amount ($ USD)"}
                        </label>
                        {promoForm.discountType === "percent" ? (
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={promoForm.percentOff}
                            onChange={(e) =>
                              setPromoForm({ ...promoForm, percentOff: Number(e.target.value) })
                            }
                            className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#FE7733]"
                            required
                          />
                        ) : (
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={promoForm.amountOffUsd}
                            onChange={(e) =>
                              setPromoForm({ ...promoForm, amountOffUsd: Number(e.target.value) })
                            }
                            className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#FE7733]"
                            required
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">Billing Duration</label>
                        <select
                          value={promoForm.duration}
                          onChange={(e) => setPromoForm({ ...promoForm, duration: e.target.value })}
                          className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FE7733]"
                        >
                          <option value="once">First Invoice Only</option>
                          <option value="repeating">Multi-Month</option>
                          <option value="forever">Forever</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs text-gray-400 mb-1">
                          Max Uses (Optional)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={promoForm.maxRedemptions}
                          onChange={(e) =>
                            setPromoForm({ ...promoForm, maxRedemptions: e.target.value })
                          }
                          placeholder="Unlimited"
                          className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#FE7733]"
                        />
                      </div>
                    </div>

                    {promoForm.duration === "repeating" && (
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">
                          Duration in Months (1–24)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={promoForm.durationInMonths}
                          onChange={(e) =>
                            setPromoForm({
                              ...promoForm,
                              durationInMonths: Number(e.target.value),
                            })
                          }
                          className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#FE7733]"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="w-full glow-btn text-xs py-2.5 flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>{actionBusy ? "Creating on Stripe..." : "Create Stripe Promo Code"}</span>
                    </button>
                  </form>
                </div>

                {/* Live Stripe Promo Codes Table */}
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 lg:col-span-2 overflow-hidden space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-white font-[Outfit]">
                        Stripe Checkout Promotion Codes
                      </h3>
                      <p className="text-xs text-gray-400">
                        Synced directly with Stripe Billing API
                      </p>
                    </div>
                    {stripeError && (
                      <span className="text-[11px] text-amber-400 font-mono">{stripeError}</span>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                          <th className="py-2.5 px-3">Code</th>
                          <th className="py-2.5 px-3">Discount</th>
                          <th className="py-2.5 px-3">Duration</th>
                          <th className="py-2.5 px-3 text-center">Redemptions</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stripePromos.map((p) => (
                          <tr
                            key={p.id}
                            className="border-b border-white/5 hover:bg-white/[0.02]"
                          >
                            <td className="py-3.5 px-3 font-mono font-bold text-white">{p.code}</td>
                            <td className="py-3.5 px-3 font-mono text-[#B1FA63] font-bold">
                              {p.percent_off
                                ? `${p.percent_off}% OFF`
                                : p.amount_off
                                  ? `$${p.amount_off} ${p.currency} OFF`
                                  : "—"}
                            </td>
                            <td className="py-3.5 px-3 text-gray-400 capitalize">
                              {p.duration === "repeating"
                                ? `${p.duration_in_months} months`
                                : p.duration}
                            </td>
                            <td className="py-3.5 px-3 text-center font-mono text-white">
                              {p.times_redeemed}
                              {p.max_redemptions ? ` / ${p.max_redemptions}` : ""}
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${p.active
                                  ? "bg-green-500/15 text-green-400 border border-green-500/25"
                                  : "bg-white/[0.05] text-gray-500 border border-white/10"
                                  }`}
                              >
                                {p.active ? "ACTIVE" : "INACTIVE"}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => handleTogglePromo(p.id, !p.active)}
                                className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer"
                              >
                                {p.active ? "Disable" : "Activate"}
                              </button>
                            </td>
                          </tr>
                        ))}

                        {stripePromos.length === 0 && (
                          <tr>
                            <td colSpan="6" className="py-10 text-center text-gray-500">
                              {isLocalMockSession
                                ? "Sign in with your real Admin account to view & manage live Stripe Promotion Codes."
                                : "No Stripe Promotion Codes created yet."}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Built-in In-App Trial Codes Telemetry */}
                  <div className="pt-4 border-t border-white/10">
                    <h4 className="text-sm font-bold text-white font-[Outfit] mb-1">
                      In-App Instant Trial Codes (No-Card Onboarding)
                    </h4>
                    <p className="text-xs text-gray-400 mb-3">
                      Redeemable inside <code className="text-gray-300">app.0machine.com</code>{" "}
                      Paywall modal — tracked via <code className="text-gray-300">promo_code_applied</code>
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      {BUILT_IN_TRIAL_CODES.map((tc) => (
                        <div
                          key={tc.code}
                          className="p-3 rounded-xl bg-[#18181B]/50 border border-white/[0.08] flex flex-col justify-between"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono font-bold text-white">{tc.code}</span>
                            <span className="font-mono text-[11px] font-bold text-[#FE7733]">
                              {trialPromoRedemptions[tc.code] || 0} uses
                            </span>
                          </div>
                          <span className="text-[11px] text-gray-400 mt-1">{tc.reward}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* 5B. PAYMENT GATEWAYS TAB (SHOPIFY-STYLE MULTI-PROVIDER VAULT) */}
          {/* ========================================== */}
          {activeTab === "gateways" && (
            <div className="space-y-8">
              {/* Top Security & Architecture Banner */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold text-white font-[Outfit] flex items-center gap-2.5">
                    <CreditCard size={20} className="text-[#FE7733]" />
                    <span>Payment Gateways &amp; Checkout Methods</span>
                  </h3>
                  <p className="text-xs text-gray-400 mt-1 max-w-2xl leading-relaxed">
                    Enable or disable payment providers across{" "}
                    <code className="text-gray-200">0machine.com</code> and{" "}
                    <code className="text-gray-200">app.0machine.com</code>{" "}
                    (Pro/Starter Subscriptions &amp; AI Credit Packs). Secret keys are encrypted at rest with{" "}
                    <strong className="text-[#B1FA63]">AES-256-GCM</strong> and never exposed to
                    client browsers.
                  </p>
                </div>

                <div className="flex items-center gap-2.5 flex-shrink-0">
                  <div className="px-3.5 py-2 rounded-xl bg-[#B1FA63]/10 border border-[#B1FA63]/25 text-xs font-mono text-[#B1FA63] flex items-center gap-2">
                    <Lock size={14} />
                    <span>
                      {paymentGateways.filter((g) => g.enabled).length} / {paymentGateways.length}{" "}
                      Active
                    </span>
                  </div>
                </div>
              </div>

              {/* 4 Gateway Cards */}
              <div className="space-y-4">
                {paymentGateways.map((gw) => {
                  const isExpanded = expandedGatewayId === gw.id;
                  const draft = gatewayDrafts[gw.id] || {};
                  const currentMode = draft.mode || gw.mode || "live";
                  const webhookFullUrl = `https://www.0machine.com${gw.webhookPath || `/api/webhooks/${gw.id}`}`;
                  const GatewayIcon = gw.id === "stripe" ? CreditCard : gw.id === "nowpayments" ? Coins : Zap;

                  return (
                    <div
                      key={gw.id}
                      className={`rounded-xl border transition-colors ${gw.enabled
                        ? "bg-[#111113] border-white/[0.14]"
                        : "bg-[#111113] border-white/[0.08]"
                        }`}
                    >
                      {/* Card Header Row */}
                      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[#18181B] border border-white/[0.08] flex items-center justify-center text-[#A1A1AA] flex-shrink-0">
                            <GatewayIcon size={16} strokeWidth={1.6} />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-medium text-[#FAFAFA]">
                                {gw.display_name}
                              </h4>
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-mono ${gw.enabled ? "text-[#B1FA63]" : "text-[#71717A]"
                                  }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${gw.enabled ? "bg-[#B1FA63]" : "bg-[#52525B]"
                                    }`}
                                />
                                {gw.enabled ? "Active" : "Disabled"}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-md bg-[#18181B] border border-white/[0.08] text-[11px] font-mono text-[#A1A1AA]">
                                {gw.mode || "live"}
                              </span>
                              <span
                                className={`text-xs font-mono ${gw.isConfigured ? "text-[#A1A1AA]" : "text-[#F59E0B]"
                                  }`}
                              >
                                {gw.isConfigured
                                  ? gw.usingEnvFallback
                                    ? "Connected (env)"
                                    : "Connected (vault)"
                                  : "Keys needed"}
                              </span>
                            </div>
                            <p className="text-xs text-[#71717A] mt-1">{gw.subtitle}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                          {gw.isConfigured && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleTestGateway(gw)}
                              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 cursor-pointer"
                            >
                              Test API
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGatewayId(isExpanded ? null : gw.id)
                            }
                            className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer"
                          >
                            {isExpanded ? "Hide Setup" : "Configure"}
                          </button>

                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleToggleGateway(gw)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${gw.enabled
                              ? "bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/25"
                              : "bg-[#B1FA63] hover:bg-[#A0EB52] text-[#09090B]"
                              }`}
                          >
                            {gw.enabled ? "Disable" : "Enable"}
                          </button>
                        </div>
                      </div>

                      {/* Expandable Credentials & Webhook Setup Drawer */}
                      {isExpanded && (
                        <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-white/[0.07] space-y-4 bg-black/20 rounded-b-2xl">
                          {gw.id === "stripe" && (
                            <div className="p-3.5 rounded-lg bg-[#18181B] border border-white/[0.08] text-xs text-[#A1A1AA]">
                              <strong className="text-[#FAFAFA] font-medium">Stripe dynamic payment methods active:</strong> Apple Pay,
                              Google Pay, Link, PayPal-via-Stripe, Klarna, and Cards automatically
                              appear at checkout based on your{" "}
                              <a
                                href="https://dashboard.stripe.com/settings/payment_methods"
                                target="_blank"
                                rel="noreferrer"
                                className="underline font-bold text-[#B1FA63]"
                              >
                                Stripe Payment Methods Dashboard
                              </a>
                              . Leave secret fields blank below to continue using your Vercel{" "}
                              <code>STRIPE_SECRET_KEY</code>.
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-xs text-gray-400 mb-1">
                                Environment Mode
                              </label>
                              <select
                                value={currentMode}
                                onChange={(e) =>
                                  updateGatewayDraft(gw.id, "mode", e.target.value)
                                }
                                className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-[#FE7733]"
                              >
                                <option value="live">Live Production</option>
                                <option value="sandbox">Sandbox / Test Mode</option>
                              </select>
                            </div>

                            {/* Webhook URL Copy Box */}
                            <div className="sm:col-span-2">
                              <label className="block text-xs text-gray-400 mb-1">
                                Webhook / IPN Callback URL (Paste in {gw.id.toUpperCase()}{" "}
                                Dashboard)
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  readOnly
                                  value={webhookFullUrl}
                                  className="flex-1 bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-gray-300 font-mono"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyTextToClipboard(
                                      webhookFullUrl,
                                      `${gw.id.toUpperCase()} Webhook URL`
                                    )
                                  }
                                  className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Copy size={13} />
                                  <span>Copy</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Provider-Specific Inputs */}
                          {gw.id === "stripe" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  Stripe Secret Key / RAK (
                                  {gw.secretMasks?.secret_key
                                    ? `Saved: ${gw.secretMasks.secret_key}`
                                    : "Not set"}
                                  )
                                </label>
                                <input
                                  type="password"
                                  value={draft.secret_key || ""}
                                  onChange={(e) =>
                                    updateGatewayDraft("stripe", "secret_key", e.target.value)
                                  }
                                  placeholder="rk_live_... or sk_live_... (leave blank to keep current)"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  Webhook Signing Secret (
                                  {gw.secretMasks?.webhook_secret
                                    ? `Saved: ${gw.secretMasks.webhook_secret}`
                                    : "Not set"}
                                  )
                                </label>
                                <input
                                  type="password"
                                  value={draft.webhook_secret || ""}
                                  onChange={(e) =>
                                    updateGatewayDraft("stripe", "webhook_secret", e.target.value)
                                  }
                                  placeholder="whsec_... (leave blank to keep current)"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                            </div>
                          )}

                          {gw.id === "paypal" && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  PayPal Client ID
                                </label>
                                <input
                                  type="text"
                                  value={
                                    draft.client_id !== undefined
                                      ? draft.client_id
                                      : gw.public_config?.client_id || ""
                                  }
                                  onChange={(e) =>
                                    updateGatewayDraft("paypal", "client_id", e.target.value)
                                  }
                                  placeholder="PayPal REST App Client ID"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  PayPal Client Secret (
                                  {gw.secretMasks?.client_secret
                                    ? `Saved: ${gw.secretMasks.client_secret}`
                                    : "Required"}
                                  )
                                </label>
                                <input
                                  type="password"
                                  value={draft.client_secret || ""}
                                  onChange={(e) =>
                                    updateGatewayDraft("paypal", "client_secret", e.target.value)
                                  }
                                  placeholder="Encrypted AES-256-GCM secret"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  Webhook ID (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={
                                    draft.webhook_id !== undefined
                                      ? draft.webhook_id
                                      : gw.public_config?.webhook_id || ""
                                  }
                                  onChange={(e) =>
                                    updateGatewayDraft("paypal", "webhook_id", e.target.value)
                                  }
                                  placeholder="Instant return capture works automatically"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                            </div>
                          )}

                          {gw.id === "nowpayments" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  NOWPayments API Key (
                                  {gw.secretMasks?.api_key
                                    ? `Saved: ${gw.secretMasks.api_key}`
                                    : "Required"}
                                  )
                                </label>
                                <input
                                  type="password"
                                  value={draft.api_key || ""}
                                  onChange={(e) =>
                                    updateGatewayDraft("nowpayments", "api_key", e.target.value)
                                  }
                                  placeholder="From NOWPayments Store Settings → API Keys"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  IPN Secret Key — HMAC-SHA512 (
                                  {gw.secretMasks?.ipn_secret
                                    ? `Saved: ${gw.secretMasks.ipn_secret}`
                                    : "Required for auto-activation"}
                                  )
                                </label>
                                <input
                                  type="password"
                                  value={draft.ipn_secret || ""}
                                  onChange={(e) =>
                                    updateGatewayDraft("nowpayments", "ipn_secret", e.target.value)
                                  }
                                  placeholder="From NOWPayments Store Settings → IPN Secret"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                            </div>
                          )}

                          {gw.id === "razorpay" && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  Razorpay Key ID
                                </label>
                                <input
                                  type="text"
                                  value={
                                    draft.key_id !== undefined
                                      ? draft.key_id
                                      : gw.public_config?.key_id || ""
                                  }
                                  onChange={(e) =>
                                    updateGatewayDraft("razorpay", "key_id", e.target.value)
                                  }
                                  placeholder="rzp_live_..."
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  Razorpay Key Secret (
                                  {gw.secretMasks?.key_secret
                                    ? `Saved: ${gw.secretMasks.key_secret}`
                                    : "Required"}
                                  )
                                </label>
                                <input
                                  type="password"
                                  value={draft.key_secret || ""}
                                  onChange={(e) =>
                                    updateGatewayDraft("razorpay", "key_secret", e.target.value)
                                  }
                                  placeholder="Encrypted AES-256-GCM secret"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-400 mb-1">
                                  Webhook Secret (
                                  {gw.secretMasks?.webhook_secret
                                    ? `Saved: ${gw.secretMasks.webhook_secret}`
                                    : "Required"}
                                  )
                                </label>
                                <input
                                  type="password"
                                  value={draft.webhook_secret || ""}
                                  onChange={(e) =>
                                    updateGatewayDraft(
                                      "razorpay",
                                      "webhook_secret",
                                      e.target.value
                                    )
                                  }
                                  placeholder="Razorpay Webhook HMAC secret"
                                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono"
                                />
                              </div>
                            </div>
                          )}

                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleSaveGateway(gw)}
                              className="px-4 py-2 rounded-lg bg-[#FE7733] hover:bg-[#E86522] text-[#09090B] font-semibold text-xs transition-colors cursor-pointer"
                            >
                              {actionBusy ? "Encrypting & saving..." : "Save gateway credentials"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Recent Multi-Gateway Webhook Ledger */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 overflow-hidden">
                <h3 className="text-base font-bold text-white font-[Outfit] mb-3">
                  Recent Multi-Gateway Webhook Fulfillment Log
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                        <th className="py-2.5 px-3">Time</th>
                        <th className="py-2.5 px-3">Provider</th>
                        <th className="py-2.5 px-3">Event Type</th>
                        <th className="py-2.5 px-3">Event / Order ID</th>
                        <th className="py-2.5 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {webhookEvents.map((ev) => (
                        <tr
                          key={`${ev.provider}-${ev.event_id}`}
                          className="border-b border-white/5 hover:bg-white/[0.02]"
                        >
                          <td className="py-3 px-3 font-mono text-gray-500">
                            {formatRelativeTime(ev.processed_at)}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold uppercase text-white">
                            {ev.provider}
                          </td>
                          <td className="py-3 px-3 font-mono text-gray-300">{ev.event_type}</td>
                          <td className="py-3 px-3 font-mono text-gray-400">{ev.event_id}</td>
                          <td className="py-3 px-3 text-right">
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-mono font-bold uppercase">
                              {ev.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {webhookEvents.length === 0 && (
                        <tr>
                          <td colSpan="5" className="py-8 text-center text-gray-500">
                            No PayPal, Crypto (NOWPayments), or Razorpay webhook events processed
                            yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* EMAIL STUDIO TAB (6 PROVIDERS + FLOWS + AI) */}
          {/* ========================================== */}
          {activeTab === "email_studio" && (
            <EmailStudioPanel
              accessToken={session?.access_token || ""}
              adminEmail={session?.user?.email || ""}
              showNotification={showNotification}
            />
          )}

          {/* ========================================== */}
          {/* TEAM & ADMINS TAB (RBAC: OWNER/ADMIN/STAFF) */}
          {/* ========================================== */}
          {activeTab === "team" && (
            <TeamAdminsPanel
              accessToken={session?.access_token || ""}
              currentAdminEmail={session?.user?.email || ""}
              showNotification={showNotification}
            />
          )}

          {/* ========================================== */}
          {/* 6. DESIGN LIBRARY TAB (EDIT + FREE TAG + BULK IMPORT) */}
          {/* ========================================== */}
          {activeTab === "designs" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Upload Single Vector Asset */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 h-fit space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white font-[Outfit]">Add Vector Asset</h3>
                  <button
                    type="button"
                    onClick={() => setShowBulkModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#B1FA63]/15 hover:bg-[#B1FA63]/25 border border-[#B1FA63]/30 text-[#B1FA63] text-[11px] font-bold cursor-pointer"
                  >
                    <Upload size={13} />
                    <span>Bulk Import</span>
                  </button>
                </div>

                <form onSubmit={handleAddDesign} className="space-y-4">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Asset Title</label>
                    <input
                      type="text"
                      value={designForm.title}
                      onChange={(e) => setDesignForm({ ...designForm, title: e.target.value })}
                      placeholder="e.g. Montessori Wooden Lantern"
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Category</label>
                      <input
                        type="text"
                        value={designForm.category}
                        onChange={(e) => setDesignForm({ ...designForm, category: e.target.value })}
                        className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">File Type</label>
                      <select
                        value={designForm.file_type}
                        onChange={(e) =>
                          setDesignForm({ ...designForm, file_type: e.target.value })
                        }
                        className="w-full bg-dark-900 border border-white/10 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                      >
                        <option value="zip">ZIP Bundle</option>
                        <option value="dxf">DXF Vector</option>
                        <option value="svg">SVG Vector</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Google Drive / Storage File URL
                    </label>
                    <input
                      type="url"
                      value={designForm.file_url}
                      onChange={(e) => setDesignForm({ ...designForm, file_url: e.target.value })}
                      placeholder="https://drive.google.com/..."
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Thumbnail Image URL</label>
                    <input
                      type="url"
                      value={designForm.thumbnail_url}
                      onChange={(e) =>
                        setDesignForm({ ...designForm, thumbnail_url: e.target.value })
                      }
                      placeholder="https://..."
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Tags (comma-separated — add <code>free</code> for Free Sample)
                    </label>
                    <input
                      type="text"
                      value={designForm.tags}
                      onChange={(e) => setDesignForm({ ...designForm, tags: e.target.value })}
                      placeholder="decor, plywood, free"
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full glow-btn text-xs py-2.5 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Upload Vector Asset</span>
                  </button>
                </form>
              </div>

              {/* Designs Library Directory */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 lg:col-span-2 overflow-hidden space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-white font-[Outfit]">
                      Designs Vault ({filteredDesigns.length} shown / {totalDesignsCount} total)
                    </h3>
                    <p className="text-xs text-gray-400">
                      Click tier badge to toggle Free Sample vs Pro Vault
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                      />
                      <input
                        type="text"
                        value={designSearch}
                        onChange={(e) => setDesignSearch(e.target.value)}
                        placeholder="Search designs..."
                        className="bg-[#18181B] border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#FE7733]"
                      />
                    </div>

                    <select
                      value={designCategoryFilter}
                      onChange={(e) => setDesignCategoryFilter(e.target.value)}
                      className="bg-[#18181B] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#FE7733]"
                    >
                      <option value="all">All Categories</option>
                      <option value="__free__">Free samples only</option>
                      {designCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                        <th className="py-3 px-3">Thumb</th>
                        <th className="py-3 px-3">Title</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3 text-center">Access Tier</th>
                        <th className="py-3 px-3 text-center">DL</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDesigns.map((d) => {
                        const tags = Array.isArray(d.tags) ? d.tags : [];
                        const isFreeSample = tags.some(
                          (t) => String(t).toLowerCase() === "free"
                        );
                        return (
                          <tr
                            key={d.id}
                            className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"
                          >
                            <td className="py-2.5 px-3">
                              {d.thumbnail_url ? (
                                <img
                                  src={d.thumbnail_url}
                                  alt=""
                                  loading="lazy"
                                  decoding="async"
                                  className="w-10 h-10 object-cover rounded-lg border border-white/10"
                                />
                              ) : (
                                <div className="w-10 h-10 bg-[#18181B] border border-white/[0.08] rounded-lg flex items-center justify-center text-[#71717A]">
                                  <FolderOpen size={16} strokeWidth={1.6} />
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <a
                                href={d.file_url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-white hover:underline block truncate max-w-[200px]"
                              >
                                {d.title}
                              </a>
                              <span className="text-[10px] font-mono text-gray-500 uppercase">
                                {d.file_type || "zip"}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-gray-400">{d.category}</td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => handleToggleDesignFreeSample(d)}
                                title="Click to toggle Free Sample vs Pro Vault"
                                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border cursor-pointer transition-colors ${isFreeSample
                                  ? "bg-[#B1FA63]/15 text-[#B1FA63] border-[#B1FA63]/35 hover:bg-[#B1FA63]/25"
                                  : "bg-[#FE7733]/15 text-[#FE7733] border-[#FE7733]/30 hover:bg-[#FE7733]/25"
                                  }`}
                              >
                                {isFreeSample ? "FREE SAMPLE" : "PRO VAULT"}
                              </button>
                            </td>
                            <td className="py-2.5 px-3 text-center text-gray-500 font-mono">
                              {d.downloads_count || 0}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingDesign({
                                      ...d,
                                      tagsInput: tags.join(", "),
                                    })
                                  }
                                  className="text-gray-300 hover:text-white p-1.5 rounded-lg border border-white/10 hover:bg-white/5 transition-colors cursor-pointer"
                                  title="Edit Design"
                                >
                                  <Edit size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDesign(d.id)}
                                  className="text-red-400 hover:text-red-500 p-1.5 rounded-lg border border-red-500/15 hover:bg-red-500/10 transition-colors cursor-pointer"
                                  title="Delete Design"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredDesigns.length === 0 && (
                        <tr>
                          <td colSpan="6" className="py-8 text-center text-gray-500">
                            No designs match your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {renderPaginationControls("designs", paginations.designs, (nextPage) =>
                  fetchAdminSectionPage("designs", {
                    page: String(nextPage),
                    pageSize: String(paginations.designs.pageSize || 50),
                    category: designCategoryFilter,
                    search: designSearch.trim(),
                  })
                )}
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* 7. BLOG CMS TAB */}
          {/* ========================================== */}
          {activeTab === "blogs" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-[#A1A1A6]">
                  Publish SEO guides linked to your tools or let Groq draft and update posts
                </p>
                <button
                  type="button"
                  onClick={() => setBlogAgentOpen(true)}
                  className="h-9 px-4 rounded-lg bg-[#18181B] hover:bg-[#232326] border border-white/[0.08] hover:border-white/[0.16] text-[#EDEDED] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-colors duration-150"
                >
                  <Bot size={16} strokeWidth={1.5} className="text-[#A1A1A6]" />
                  SEO Blog Agent
                </button>
              </div>
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          autoBlogConfig.enabled ? "bg-[#4CC38A]" : "bg-[#6B6B73]"
                        }`}
                      />
                      <h4 className="text-[14px] font-medium text-[#EDEDED]">
                        Auto-Blog Auto-Pilot
                      </h4>
                      <span className="text-[12px] font-mono text-[#85858B]">
                        {autoBlogConfig.enabled ? "ON" : "OFF"}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#85858B]">
                      Runs automatically at 14:00 UTC via existing daily cron · Sends Bark push on publish
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveAutoBlog({ enabled: !autoBlogConfig.enabled })
                      }
                      disabled={autoBlogBusy === "save"}
                      className={`h-9 px-3 rounded-lg border text-[13px] font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-colors duration-150 ${
                        autoBlogConfig.enabled
                          ? "bg-[#27272A] border-white/[0.16] text-[#EDEDED]"
                          : "bg-[#18181B] border-white/[0.08] text-[#A1A1A6] hover:text-[#EDEDED]"
                      }`}
                    >
                      {autoBlogConfig.enabled ? "Pause" : "Enable"}
                    </button>
                    <select
                      aria-label="Auto-Blog cadence"
                      value={autoBlogConfig.cadenceDays}
                      onChange={(e) =>
                        setAutoBlogConfig((prev) => ({
                          ...prev,
                          cadenceDays: Number(e.target.value) || 3,
                        }))
                      }
                      className="h-9 rounded-lg bg-[#18181B] border border-white/[0.08] px-3 text-[12px] font-mono text-[#EDEDED] focus:outline-none focus:border-[#FE7733]/60"
                    >
                      <option value={1}>Daily</option>
                      <option value={2}>Every 2 days</option>
                      <option value={3}>Every 3 days</option>
                      <option value={7}>Weekly</option>
                    </select>
                    <input
                      type="text"
                      value={autoBlogConfig.focusTopic}
                      onChange={(e) =>
                        setAutoBlogConfig((prev) => ({
                          ...prev,
                          focusTopic: e.target.value,
                        }))
                      }
                      placeholder="Optional focus topic"
                      className="h-9 w-48 rounded-lg bg-[#18181B] border border-white/[0.08] px-3 text-[12px] text-[#EDEDED] placeholder-[#6B6B73] focus:outline-none focus:border-[#FE7733]/60"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveAutoBlog()}
                      disabled={autoBlogBusy === "save"}
                      className="h-9 px-3 rounded-lg bg-[#18181B] hover:bg-[#232326] border border-white/[0.08] hover:border-white/[0.16] text-[#EDEDED] text-[13px] cursor-pointer disabled:opacity-50"
                    >
                      {autoBlogBusy === "save" ? "Saving…" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={handleRunAutoBlogNow}
                      disabled={autoBlogBusy === "run"}
                      className="h-9 px-4 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] disabled:bg-[#232326] disabled:text-[#6B6B73] text-[#111113] text-[13px] font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-colors duration-150"
                    >
                      {autoBlogBusy === "run" ? "Writing…" : "Auto-Write & Publish 1 Now"}
                    </button>
                  </div>
                </div>
                {(autoBlogConfig.lastSlug || autoBlogDueInfo?.nextDueAt || autoBlogConfig.lastError) && (
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/[0.06] text-[12px] font-mono text-[#85858B] tabular-nums">
                    {autoBlogConfig.lastSlug && (
                      <span>
                        Last published:{" "}
                        <a
                          href={`/blog/${autoBlogConfig.lastSlug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#EDEDED] hover:text-[#FE7733] underline"
                        >
                          /blog/{autoBlogConfig.lastSlug}
                        </a>
                      </span>
                    )}
                    {autoBlogDueInfo?.nextDueAt && (
                      <span>
                        Next due: {new Date(autoBlogDueInfo.nextDueAt).toLocaleDateString()}
                      </span>
                    )}
                    {autoBlogConfig.lastError && (
                      <span className="text-[#E5484D]">Error: {autoBlogConfig.lastError}</span>
                    )}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 h-fit lg:col-span-1">
                <h3 className="text-lg font-bold text-white font-[Outfit] mb-4">Write Blog Post</h3>
                <form onSubmit={handleAddBlog} className="space-y-4">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Post Title</label>
                    <input
                      type="text"
                      value={blogForm.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        const slug = title
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/(^-|-$)/g, "");
                        setBlogForm({ ...blogForm, title, slug });
                      }}
                      placeholder="How to quote laser cut jobs"
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">SEO URL Slug</label>
                    <input
                      type="text"
                      value={blogForm.slug}
                      onChange={(e) => setBlogForm({ ...blogForm, slug: e.target.value })}
                      placeholder="how-to-quote-laser-cut-jobs"
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Cover Image Link (URL)
                    </label>
                    <input
                      type="text"
                      value={blogForm.cover_image}
                      onChange={(e) => setBlogForm({ ...blogForm, cover_image: e.target.value })}
                      placeholder="/assets/nanobanana/hero-laser-os.webp"
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Meta Description / Excerpt
                    </label>
                    <textarea
                      rows="2"
                      value={blogForm.excerpt}
                      onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                      placeholder="A short summary of the article for search results..."
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Article Content (HTML or Markdown)
                    </label>
                    <textarea
                      rows="8"
                      value={blogForm.content}
                      onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                      placeholder="Write your article here..."
                      className="w-full bg-[#111113] border border-white/[0.08] rounded-xl px-4 py-2 text-white focus:outline-none focus:border-accent-500 text-xs font-mono"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full glow-btn text-xs py-2.5 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Publish Post</span>
                  </button>
                </form>
              </div>

              <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 lg:col-span-2 overflow-hidden">
                <h3 className="text-lg font-bold text-white font-[Outfit] mb-4">
                  Published Blog Posts
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                        <th className="py-3 px-4">Title</th>
                        <th className="py-3 px-4">Slug</th>
                        <th className="py-3 px-4">Published Date</th>
                        <th className="py-3 px-4 text-right">Delete</th>
                      </tr>
                    </thead>
                    <tbody>
                      {blogs.map((b) => (
                        <tr
                          key={b.id}
                          className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"
                        >
                          <td className="py-3 px-4 font-semibold text-white">{b.title}</td>
                          <td className="py-3 px-4 text-accent-400 font-mono">/blog/{b.slug}</td>
                          <td className="py-3 px-4 text-gray-500">
                            {new Date(b.published_at).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteBlog(b.id)}
                              className="text-red-400 hover:text-red-500 p-1 rounded-lg border border-red-500/10 hover:bg-red-500/5 transition-colors cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {blogs.length === 0 && (
                        <tr>
                          <td colSpan="4" className="py-8 text-center text-gray-500">
                            No blog posts published yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {renderPaginationControls("blogs", paginations.blogs, (nextPage) =>
                  fetchAdminSectionPage("blogs", {
                    page: String(nextPage),
                    pageSize: String(paginations.blogs.pageSize || 25),
                  })
                )}
              </div>
            </div>
            </div>
          )}

          {/* ========================================== */}
          {/* 8. LIVE ANALYTICS TAB */}
          {/* ========================================== */}
          {activeTab === "analytics" &&
            (() => {
              const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
              const liveSessions = new Set(
                analyticsEvents
                  .filter((e) => new Date(e.created_at) >= fiveMinsAgo)
                  .map((e) => e.session_id)
              ).size;

              const totalViews = analyticsEvents.filter((e) => e.event_name === "pageview").length;
              const uniqueVisitors = new Set(
                analyticsEvents.map((e) => e.session_id).filter(Boolean)
              ).size;

              const CRO_CLICK_EVENTS = [
                "cta_click",
                "signup_started",
                "hero_primary_cta_click",
                "hero_secondary_cta_click",
                "pricing_plan_click",
                "ai_studio_click",
                "cad_generator_click",
                "design_vault_click",
              ];

              const convertingSessions = new Set(
                analyticsEvents
                  .filter(
                    (e) =>
                      e.event_name === "cta_click" ||
                      e.event_name === "signup_started" ||
                      e.event_name === "hero_primary_cta_click" ||
                      e.event_name === "pricing_plan_click" ||
                      (e.event_name === "pageview" &&
                        e.page_path === "/dashboard?subscription=success")
                  )
                  .map((e) => e.session_id)
                  .filter(Boolean)
              ).size;

              const conversionRate =
                uniqueVisitors > 0 ? ((convertingSessions / uniqueVisitors) * 100).toFixed(1) : 0;

              const pageCounts = {};
              analyticsEvents
                .filter((e) => e.event_name === "pageview")
                .forEach((e) => {
                  const path = e.page_path || "/";
                  pageCounts[path] = (pageCounts[path] || 0) + 1;
                });
              const topPages = Object.entries(pageCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 7);

              const referrerCounts = {};
              analyticsEvents.forEach((e) => {
                let ref = e.referrer || "direct";
                if (ref.includes("://")) {
                  ref = ref.split("://")[1].split("/")[0];
                }
                if (ref.startsWith("www.")) {
                  ref = ref.substring(4);
                }
                referrerCounts[ref] = (referrerCounts[ref] || 0) + 1;
              });
              const topReferrers = Object.entries(referrerCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 7);

              const ctaDetails = {};
              analyticsEvents
                .filter(
                  (e) => CRO_CLICK_EVENTS.includes(e.event_name) || e.event_name === "faq_interaction"
                )
                .forEach((e) => {
                  let label = e.event_name;
                  if (e.event_name === "cta_click") {
                    label = `cta_click · ${e.metadata?.button || "unknown"}`;
                  } else if (e.event_name === "signup_started") {
                    label = `signup_started · ${e.metadata?.source || "direct"}`;
                  } else if (e.event_name === "pricing_plan_click") {
                    label = `pricing_plan_click · ${e.metadata?.plan || "plan"} (${e.metadata?.billing_cycle || "cycle"
                      })`;
                  } else if (e.event_name === "cad_generator_click") {
                    label = `cad_generator_click · ${e.metadata?.generator || e.metadata?.source || "tool"
                      }`;
                  } else if (e.event_name === "ai_studio_click") {
                    label = `ai_studio_click · ${e.metadata?.action || e.metadata?.source || "studio"
                      }`;
                  } else if (e.event_name === "design_vault_click") {
                    label = `design_vault_click · ${e.metadata?.action || e.metadata?.source || "vault"
                      }`;
                  } else if (e.event_name === "faq_interaction") {
                    label = `faq_interaction · ${e.metadata?.question_id || "item"}`;
                  }
                  ctaDetails[label] = (ctaDetails[label] || 0) + 1;
                });

              const sectionViews = {
                "Landing Page Views (landing_page_view)": analyticsEvents.filter(
                  (e) => e.event_name === "landing_page_view"
                ).length,
                "Ecosystem / Workshop Bento (workshop_section_view)": analyticsEvents.filter(
                  (e) => e.event_name === "workshop_section_view"
                ).length,
                "Sheet Nesting Engagement (nesting_section_view)": analyticsEvents.filter(
                  (e) => e.event_name === "nesting_section_view"
                ).length,
                "Pricing Section Reached (pricing_section_view)": analyticsEvents.filter(
                  (e) => e.event_name === "pricing_section_view"
                ).length,
              };

              const utmCounts = {};
              analyticsEvents.forEach((e) => {
                const src = e.metadata?.utm_source;
                const camp = e.metadata?.utm_campaign;
                if (src || camp) {
                  const key = `${src || "unknown"} / ${e.metadata?.utm_medium || "none"} · ${camp || "no-campaign"
                    }`;
                  utmCounts[key] = (utmCounts[key] || 0) + 1;
                }
              });
              const topUtmCampaigns = Object.entries(utmCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 7);

              return (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 relative overflow-hidden">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-xs font-semibold text-gray-500 font-medium">
                          Live Active Users
                        </span>
                        <span className="w-1.5 h-1.5 rounded-full bg-[#B1FA63] mt-2 flex-shrink-0" />
                      </div>
                      <h3 className="text-3xl font-bold text-white font-[Outfit]">
                        {liveSessions}
                      </h3>
                      <p className="text-[10px] text-green-400 mt-2">
                        Active sessions (last 5 mins)
                      </p>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-xs font-semibold text-gray-500 font-medium">
                          Pageviews (90d)
                        </span>
                        <span className="p-1.5 bg-accent-500/10 rounded-lg text-accent-400">
                          <BarChart2 size={16} />
                        </span>
                      </div>
                      <h3 className="text-3xl font-bold text-white font-[Outfit]">{totalViews}</h3>
                      <p className="text-[10px] text-gray-500 mt-2">Total tracked page loads</p>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                      <span className="text-xs font-medium text-[#71717A]">
                        Unique visitors
                      </span>
                      <h3 className="text-3xl font-medium text-[#FAFAFA] tabular-nums mt-2">
                        {uniqueVisitors}
                      </h3>
                      <p className="text-xs text-[#71717A] mt-1.5">Unique anonymous device IDs</p>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-xs font-semibold text-gray-500 font-medium">
                          CTA Conversion Rate
                        </span>
                        <span className="p-1.5 bg-blue-500/10 rounded-lg text-blue-400">
                          <Eye size={16} />
                        </span>
                      </div>
                      <h3 className="text-3xl font-bold text-white font-[Outfit]">
                        {conversionRate}%
                      </h3>
                      <p className="text-[10px] text-gray-500 mt-2">
                        Unique clicks on trials / visits
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 overflow-hidden">
                      <h3 className="text-base font-bold text-white font-[Outfit] mb-4">
                        Top Visited Pages
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                              <th className="py-2.5 px-4">Page Path</th>
                              <th className="py-2.5 px-4 text-right">Views</th>
                            </tr>
                          </thead>
                          <tbody>
                            {topPages.map(([path, count]) => (
                              <tr key={path} className="border-b border-white/5 hover:bg-white/[0.02]">
                                <td className="py-3 px-4 font-mono text-gray-300">{path}</td>
                                <td className="py-3 px-4 text-right text-white font-bold">
                                  {count}
                                </td>
                              </tr>
                            ))}
                            {topPages.length === 0 && (
                              <tr>
                                <td colSpan="2" className="py-6 text-center text-gray-500">
                                  No page views recorded yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 overflow-hidden">
                      <h3 className="text-base font-bold text-white font-[Outfit] mb-4">
                        Top Traffic Referrers
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                              <th className="py-2.5 px-4">Referrer Source</th>
                              <th className="py-2.5 px-4 text-right">Visits</th>
                            </tr>
                          </thead>
                          <tbody>
                            {topReferrers.map(([ref, count]) => (
                              <tr key={ref} className="border-b border-white/5 hover:bg-white/[0.02]">
                                <td className="py-3 px-4 font-semibold text-gray-300">
                                  {ref === "direct" ? "Direct traffic" : ref}
                                </td>
                                <td className="py-3 px-4 text-right text-white font-bold">
                                  {count}
                                </td>
                              </tr>
                            ))}
                            {topReferrers.length === 0 && (
                              <tr>
                                <td colSpan="2" className="py-6 text-center text-gray-500">
                                  No referrer data recorded yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 overflow-hidden">
                    <h3 className="text-base font-bold text-white font-[Outfit] mb-4">
                      CTA Button Click Breakdown
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                            <th className="py-2.5 px-4">Button Identifier (CTA Target)</th>
                            <th className="py-2.5 px-4 text-right">Click Count</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(ctaDetails).map(([btn, count]) => (
                            <tr key={btn} className="border-b border-white/5 hover:bg-white/[0.02]">
                              <td className="py-3 px-4 font-mono text-gray-300">{btn}</td>
                              <td className="py-3 px-4 text-right text-white font-bold">{count}</td>
                            </tr>
                          ))}
                          {Object.keys(ctaDetails).length === 0 && (
                            <tr>
                              <td colSpan="2" className="py-6 text-center text-gray-500">
                                No button clicks tracked yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 overflow-hidden">
                      <h3 className="text-base font-bold text-white font-[Outfit] mb-4">
                        Landing Page Section Engagement
                      </h3>
                      <div className="space-y-3 text-xs">
                        {Object.entries(sectionViews).map(([secLabel, secCount]) => (
                          <div
                            key={secLabel}
                            className="flex items-center justify-between bg-[#18181B]/50 border border-white/[0.08] p-3 rounded-xl"
                          >
                            <span className="text-gray-300 font-medium">{secLabel}</span>
                            <span className="font-mono font-bold text-white">{secCount}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 overflow-hidden">
                      <h3 className="text-base font-bold text-white font-[Outfit] mb-4">
                        UTM Campaign Attribution
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-white/10 text-gray-500 font-medium font-semibold">
                              <th className="py-2.5 px-4">Source / Medium · Campaign</th>
                              <th className="py-2.5 px-4 text-right">Events</th>
                            </tr>
                          </thead>
                          <tbody>
                            {topUtmCampaigns.map(([utmKey, count]) => (
                              <tr
                                key={utmKey}
                                className="border-b border-white/5 hover:bg-white/[0.02]"
                              >
                                <td className="py-3 px-4 font-mono text-gray-300">{utmKey}</td>
                                <td className="py-3 px-4 text-right text-white font-bold">
                                  {count}
                                </td>
                              </tr>
                            ))}
                            {topUtmCampaigns.length === 0 && (
                              <tr>
                                <td colSpan="2" className="py-6 text-center text-gray-500">
                                  No UTM-tagged campaign traffic recorded yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* ========================================== */}
          {/* 9. CONVERSION FUNNEL TAB */}
          {/* ========================================== */}
          {activeTab === "funnel" &&
            (() => {
              const now = Date.now();
              let cutoffMs = 0;
              if (funnelDateFilter === "today") cutoffMs = 24 * 60 * 60 * 1000;
              else if (funnelDateFilter === "7d") cutoffMs = 7 * 24 * 60 * 60 * 1000;
              else if (funnelDateFilter === "30d") cutoffMs = 30 * 24 * 60 * 60 * 1000;
              else if (funnelDateFilter === "90d") cutoffMs = 90 * 24 * 60 * 60 * 1000;

              const filteredEvents = analyticsEvents.filter((e) => {
                if (cutoffMs === 0) return true;
                return new Date(e.created_at) >= new Date(now - cutoffMs);
              });

              const signupStartsCount = filteredEvents.filter(
                (e) => e.event_name === "signup_started"
              ).length;
              const pricingPlanClicks = filteredEvents.filter(
                (e) => e.event_name === "pricing_plan_click"
              );
              const proPlanClicks = pricingPlanClicks.filter(
                (e) => e.metadata?.plan === "pro"
              ).length;
              const starterPlanClicks = pricingPlanClicks.filter(
                (e) => e.metadata?.plan === "starter"
              ).length;
              const freePlanClicks = pricingPlanClicks.filter(
                (e) => e.metadata?.plan === "free"
              ).length;

              const signupsCount =
                filteredEvents.filter(
                  (e) => e.event_name === "signup_completed" || e.event_name === "sign_up"
                ).length || usersList.length;

              const activatedCount = filteredEvents.filter(
                (e) => e.event_name === "activated"
              ).length;

              const proViewsEvents = filteredEvents.filter(
                (e) => e.event_name === "pro_feature_viewed"
              );
              const proViewsCount = proViewsEvents.length;

              const designLibraryViews = proViewsEvents.filter(
                (e) => e.metadata?.feature === "design_library"
              ).length;
              const nestingViews = proViewsEvents.filter(
                (e) => e.metadata?.feature === "nesting"
              ).length;
              const invoiceViews = proViewsEvents.filter(
                (e) => e.metadata?.feature === "invoice_generator"
              ).length;

              const checkoutsCount = filteredEvents.filter(
                (e) => e.event_name === "checkout_started" || e.event_name === "purchase_attempt"
              ).length;

              const paidEventsCount = filteredEvents.filter(
                (e) => e.event_name === "subscription_paid"
              ).length;
              const paidCount = Math.max(paidEventsCount, activeSubsCount);

              const signupToActivated =
                signupsCount > 0 ? ((activatedCount / signupsCount) * 100).toFixed(1) : "0.0";
              const activatedToProViewed =
                activatedCount > 0 ? ((proViewsCount / activatedCount) * 100).toFixed(1) : "0.0";
              const proViewedToCheckout =
                proViewsCount > 0 ? ((checkoutsCount / proViewsCount) * 100).toFixed(1) : "0.0";
              const checkoutToPaid =
                checkoutsCount > 0 ? ((paidCount / checkoutsCount) * 100).toFixed(1) : "0.0";
              const overallSignupToPaid =
                signupsCount > 0 ? ((paidCount / signupsCount) * 100).toFixed(1) : "0.0";

              return (
                <div className="space-y-8">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#111113] border border-white/[0.08] p-4 rounded-xl">
                    <div>
                      <h3 className="text-lg font-bold text-white font-[Outfit]">
                        Conversion Funnel &amp; Pixel Analytics
                      </h3>
                      <p className="text-xs text-gray-400">
                        Track user progression from signup intent to paid Pro subscription
                      </p>
                    </div>

                    <div className="flex items-center gap-2 bg-dark-900 border border-white/10 p-1 rounded-xl text-xs">
                      {[
                        { id: "today", label: "Today" },
                        { id: "7d", label: "7 Days" },
                        { id: "30d", label: "30 Days" },
                        { id: "90d", label: "90 Days" },
                        { id: "all", label: "All Time" },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFunnelDateFilter(f.id)}
                          className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${funnelDateFilter === f.id
                            ? "bg-accent-500 text-white font-semibold"
                            : "text-gray-400 hover:text-white"
                            }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                      <div className="text-xs font-medium text-[#71717A] mb-2">
                        Step 1 — Signup
                      </div>
                      <h4 className="text-3xl font-medium text-[#FAFAFA] tabular-nums">
                        {signupsCount}
                      </h4>
                      <p className="text-xs text-[#A1A1AA] mt-1">Total registrations</p>
                      <div className="mt-4 pt-3 border-t border-white/[0.08] text-xs text-[#71717A] tabular-nums">
                        CTA clicks: <span className="text-[#FAFAFA] font-medium">{signupStartsCount}</span>
                      </div>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                      <div className="text-xs font-medium text-[#71717A] mb-2">
                        Step 2 — Activated
                      </div>
                      <h4 className="text-3xl font-medium text-[#FAFAFA] tabular-nums">
                        {activatedCount}
                      </h4>
                      <p className="text-xs text-[#A1A1AA] mt-1">Ran calculation</p>
                      <div className="mt-4 pt-3 border-t border-white/[0.08] text-xs text-[#A1A1AA] tabular-nums">
                        {signupToActivated}% conversion
                      </div>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                      <div className="text-xs font-medium text-[#71717A] mb-2">
                        Step 3 — Pro viewed
                      </div>
                      <h4 className="text-3xl font-medium text-[#FAFAFA] tabular-nums">
                        {proViewsCount}
                      </h4>
                      <p className="text-xs text-[#A1A1AA] mt-1">Opened Pro tool</p>
                      <div className="mt-4 pt-3 border-t border-white/[0.08] text-xs text-[#A1A1AA] tabular-nums">
                        {activatedToProViewed}% conversion
                      </div>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
                      <div className="text-xs font-medium text-[#71717A] mb-2">
                        Step 4 — Checkout
                      </div>
                      <h4 className="text-3xl font-medium text-[#FAFAFA] tabular-nums">
                        {checkoutsCount}
                      </h4>
                      <p className="text-xs text-[#A1A1AA] mt-1">Clicked upgrade</p>
                      <div className="mt-4 pt-3 border-t border-white/[0.08] text-xs text-[#A1A1AA] tabular-nums">
                        {proViewedToCheckout}% conversion
                      </div>
                    </div>

                    <div className="bg-[#111113] border border-[#FE7733]/35 rounded-xl p-5">
                      <div className="text-xs font-medium text-[#FE7733] mb-2">
                        Step 5 — Paid
                      </div>
                      <h4 className="text-3xl font-medium text-[#FE7733] tabular-nums">
                        {paidCount}
                      </h4>
                      <p className="text-xs text-[#A1A1AA] mt-1">Verified subscribers</p>
                      <div className="mt-4 pt-3 border-t border-white/[0.08] text-xs text-[#FAFAFA] font-medium tabular-nums">
                        {overallSignupToPaid}% overall
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6">
                      <h3 className="text-sm font-medium text-[#FAFAFA] mb-5">
                        Funnel conversion rates
                      </h3>

                      <div className="space-y-4 text-xs">
                        <div>
                          <div className="flex justify-between mb-1.5">
                            <span className="text-[#A1A1AA]">Signup to activation</span>
                            <span className="text-[#FAFAFA] font-mono tabular-nums">{signupToActivated}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-[#18181B] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#52525B] rounded-full"
                              style={{ width: `${Math.min(parseFloat(signupToActivated), 100)}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-1.5">
                            <span className="text-[#A1A1AA]">Activation to Pro viewed</span>
                            <span className="text-[#FAFAFA] font-mono tabular-nums">{activatedToProViewed}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-[#18181B] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#52525B] rounded-full"
                              style={{
                                width: `${Math.min(parseFloat(activatedToProViewed), 100)}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-1.5">
                            <span className="text-[#A1A1AA]">
                              Pro viewed to checkout
                            </span>
                            <span className="text-[#FAFAFA] font-mono tabular-nums">{proViewedToCheckout}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-[#18181B] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#71717A] rounded-full"
                              style={{
                                width: `${Math.min(parseFloat(proViewedToCheckout), 100)}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-1.5">
                            <span className="text-[#A1A1AA]">
                              Checkout to paid
                            </span>
                            <span className="text-[#FAFAFA] font-mono tabular-nums">{checkoutToPaid}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-[#18181B] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#B1FA63] rounded-full"
                              style={{ width: `${Math.min(parseFloat(checkoutToPaid), 100)}%` }}
                            />
                          </div>
                        </div>

                        <div className="pt-3 border-t border-white/[0.08]">
                          <div className="flex justify-between mb-1.5 text-sm">
                            <span className="text-[#FAFAFA] font-medium">Overall signup to paid</span>
                            <span className="text-[#FE7733] font-mono font-medium tabular-nums">{overallSignupToPaid}%</span>
                          </div>
                          <div className="w-full h-2 bg-[#18181B] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#FE7733] rounded-full"
                              style={{
                                width: `${Math.min(parseFloat(overallSignupToPaid), 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6">
                      <h3 className="text-sm font-medium text-[#FAFAFA] mb-5">
                        Pro feature views
                      </h3>

                      <div className="space-y-3">
                        <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-lg p-4 flex items-center justify-between">
                          <div>
                            <div className="font-medium text-[#FAFAFA] text-sm">Design library</div>
                            <div className="text-[#71717A] text-xs mt-0.5">
                              Cut-ready vector templates
                            </div>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="text-lg font-medium text-[#FAFAFA]">
                              {designLibraryViews}
                            </div>
                            <div className="text-xs text-[#71717A]">Views</div>
                          </div>
                        </div>

                        <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-lg p-4 flex items-center justify-between">
                          <div>
                            <div className="font-medium text-[#FAFAFA] text-sm">Nesting tool</div>
                            <div className="text-[#71717A] text-xs mt-0.5">
                              Sheet layout and material optimization
                            </div>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="text-lg font-medium text-[#FAFAFA]">{nestingViews}</div>
                            <div className="text-xs text-[#71717A]">Views</div>
                          </div>
                        </div>

                        <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-lg p-4 flex items-center justify-between">
                          <div>
                            <div className="font-medium text-[#FAFAFA] text-sm">Invoice generator</div>
                            <div className="text-[#71717A] text-xs mt-0.5">
                              Client quote and invoice PDFs
                            </div>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="text-lg font-medium text-[#FAFAFA]">{invoiceViews}</div>
                            <div className="text-xs text-[#71717A]">Views</div>
                          </div>
                        </div>

                        <div className="bg-[#18181B]/60 border border-white/[0.08] rounded-lg p-4 flex items-center justify-between">
                          <div>
                            <div className="font-medium text-[#FAFAFA] text-sm">
                              Pricing plan intent
                            </div>
                            <div className="text-[#71717A] text-xs mt-0.5 tabular-nums">
                              Pro: {proPlanClicks} · Starter: {starterPlanClicks} · Free:{" "}
                              {freePlanClicks}
                            </div>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="text-lg font-medium text-[#FAFAFA]">
                              {pricingPlanClicks.length}
                            </div>
                            <div className="text-xs text-[#A1A1AA]">
                              Plan clicks
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
        </main>
      </div>

      {/* ========================================== */}
      {/* MODAL 1: MANAGE USER PLAN & GIFT CREDITS */}
      {/* ========================================== */}
      {managedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-[#111113] border border-white/10 rounded-xl p-6 w-full max-w-lg space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white font-[Outfit]">
                  Manage User Account
                </h3>
                <p className="text-xs text-gray-400 font-mono mt-0.5">{managedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setManagedUser(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Manual Subscription Override Buttons */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-gray-300 font-medium">
                Manual Plan Override
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleOverridePlan(managedUser.user_id, "pro", "active", 30)}
                  className="px-3.5 py-2.5 rounded-lg bg-[#FE7733]/15 hover:bg-[#FE7733]/25 border border-[#FE7733]/35 text-[#FE7733] font-medium text-xs text-left cursor-pointer"
                >
                  Grant Pro (30 days)
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleOverridePlan(managedUser.user_id, "pro", "trialing", 7)}
                  className="px-3.5 py-2.5 rounded-lg bg-[#18181B] hover:bg-[#202024] border border-white/[0.12] text-[#FAFAFA] font-medium text-xs text-left cursor-pointer"
                >
                  Grant 7-day Pro trial
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleOverridePlan(managedUser.user_id, "pro", "active", null)}
                  className="px-3.5 py-2.5 rounded-lg bg-[#18181B] hover:bg-[#202024] border border-[#B1FA63]/35 text-[#B1FA63] font-medium text-xs text-left cursor-pointer"
                >
                  Grant unlimited Pro
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleOverridePlan(managedUser.user_id, "free", "free", null)}
                  className="px-3.5 py-2.5 rounded-lg bg-[#18181B] hover:bg-[#202024] border border-white/[0.08] text-[#A1A1AA] font-medium text-xs text-left cursor-pointer"
                >
                  Reset to free tier
                </button>
              </div>
            </div>

            {/* Quick Gift AI Credits */}
            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-300 font-medium">
                  Gift AI Studio Credits
                </span>
                <span className="text-xs font-mono text-[#B1FA63]">
                  Current Balance: {managedUser.ai_balance ?? 0} cr
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={modalCredits}
                  onChange={(e) => setModalCredits(Number(e.target.value))}
                  className="w-24 bg-[#18181B] border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
                <input
                  type="text"
                  value={modalCreditNote}
                  onChange={(e) => setModalCreditNote(e.target.value)}
                  placeholder="Optional note (e.g. Support bonus)"
                  className="flex-1 bg-[#18181B] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    handleGiftCredits(managedUser.user_id, modalCredits, modalCreditNote)
                  }
                  className="px-3.5 py-2 rounded-xl bg-[#B1FA63] hover:bg-[#A0EB52] text-[#09090B] font-bold text-xs whitespace-nowrap cursor-pointer"
                >
                  + Gift
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 2: EDIT DESIGN ASSET */}
      {/* ========================================== */}
      {editingDesign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={handleSaveDesignEdit}
            className="bg-[#111113] border border-white/10 rounded-xl p-6 w-full max-w-lg space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold text-white font-[Outfit]">Edit Vector Asset</h3>
              <button
                type="button"
                onClick={() => setEditingDesign(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">Title</label>
              <input
                type="text"
                value={editingDesign.title}
                onChange={(e) => setEditingDesign({ ...editingDesign, title: e.target.value })}
                className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Category</label>
                <input
                  type="text"
                  value={editingDesign.category || ""}
                  onChange={(e) =>
                    setEditingDesign({ ...editingDesign, category: e.target.value })
                  }
                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">File Type</label>
                <select
                  value={editingDesign.file_type || "zip"}
                  onChange={(e) =>
                    setEditingDesign({ ...editingDesign, file_type: e.target.value })
                  }
                  className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white"
                >
                  <option value="zip">ZIP Bundle</option>
                  <option value="dxf">DXF Vector</option>
                  <option value="svg">SVG Vector</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">File URL</label>
              <input
                type="url"
                value={editingDesign.file_url || ""}
                onChange={(e) => setEditingDesign({ ...editingDesign, file_url: e.target.value })}
                className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">Thumbnail URL</label>
              <input
                type="url"
                value={editingDesign.thumbnail_url || ""}
                onChange={(e) =>
                  setEditingDesign({ ...editingDesign, thumbnail_url: e.target.value })
                }
                className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Tags (comma-separated — include <code>free</code> for Free Sample)
              </label>
              <input
                type="text"
                value={editingDesign.tagsInput || ""}
                onChange={(e) =>
                  setEditingDesign({ ...editingDesign, tagsInput: e.target.value })
                }
                className="w-full bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDesign(null)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="px-4 py-2 rounded-xl bg-[#FE7733] hover:bg-[#E86522] text-xs font-bold text-white cursor-pointer"
              >
                {actionBusy ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 3: BULK IMPORT DESIGNS (JSON / CSV) */}
      {/* ========================================== */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form
            onSubmit={handleBulkImportDesigns}
            className="bg-[#111113] border border-white/10 rounded-xl p-6 w-full max-w-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-lg font-bold text-white font-[Outfit]">
                  Bulk Import Vector Designs (JSON or CSV)
                </h3>
                <p className="text-xs text-gray-400">
                  Import up to 200 laser designs at once into <code>public.designs</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-[11px] text-gray-400 bg-[#18181B]/60 border border-white/[0.08] rounded-xl p-3 font-mono space-y-1">
              <div className="text-gray-300 font-bold">Accepted CSV format (one per line):</div>
              <div>title,category,file_url,thumbnail_url,file_type,tags</div>
              <div className="text-gray-500">
                Or paste a JSON array: [&#123;&quot;title&quot;:&quot;Box&quot;,&quot;category&quot;:&quot;Boxes&quot;,&quot;file_url&quot;:&quot;https://...&quot;&#125;]
              </div>
            </div>

            <textarea
              rows={9}
              value={bulkInputText}
              onChange={(e) => setBulkInputText(e.target.value)}
              placeholder={`Oak Wine Box,Boxes,https://drive.google.com/file/1,https://img.com/1.webp,zip,box;gift\nMandala Coaster,Decor,https://drive.google.com/file/2,https://img.com/2.webp,svg,coaster;free`}
              className="w-full bg-[#18181B] border border-white/10 rounded-xl p-3.5 text-xs text-white font-mono focus:outline-none focus:border-[#FE7733]"
              required
            />

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-mono text-[#B1FA63]">
                Parsed valid rows: {parseBulkDesignsText(bulkInputText).length}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy || parseBulkDesignsText(bulkInputText).length === 0}
                  className="px-4 py-2 rounded-xl bg-[#B1FA63] hover:bg-[#A0EB52] disabled:opacity-50 text-xs font-bold text-[#09090B] cursor-pointer"
                >
                  {actionBusy
                    ? "Importing..."
                    : `Import ${parseBulkDesignsText(bulkInputText).length} Designs`}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      <AdminAgentDrawer
        open={blogAgentOpen}
        onClose={() => setBlogAgentOpen(false)}
        mode="blog"
        accessToken={session?.access_token}
        onExecuteAction={handleExecuteBlogAgentAction}
        notify={showNotification}
      />
    </div>
  );
}
