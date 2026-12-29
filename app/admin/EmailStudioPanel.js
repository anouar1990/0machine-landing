"use client";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Send,
  PenLine,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Trash2,
  Play,
  Lock,
  Search,
  Save,
  ChevronDown,
  ChevronUp,
  Bot,
} from "lucide-react";
import { parseProviderCredentialsCsv, resolveDefaultSmtpHost } from "../lib/smtp-csv-parser";
import {
  buildContactImportGroups,
  normalizeTagName,
  parseContactsCsv,
} from "../lib/contacts-csv";
import { DEFAULT_EMAIL_BRAND, normalizeBrandProfile } from "../lib/email-templates";
import { SEGMENT_PREFIX } from "../lib/email-segments";
import ContactProfileDrawer from "./ContactProfileDrawer";
import AdminAgentDrawer from "./AdminAgentDrawer";

const EASE_CLASS = "transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

const SUB_TABS = [
  { id: "overview", label: "Dashboard" },
  { id: "campaigns", label: "Campaigns" },
  { id: "flows", label: "Flows", countKey: "flows" },
  { id: "contacts", label: "Audience" },
  { id: "settings", label: "Settings" },
];

const INPUT_CLASS =
  "w-full h-9 rounded-lg bg-[#18181B] border border-white/[0.08] hover:border-white/[0.16] focus:border-[#FE7733]/60 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FE7733]/30 px-3 text-[13px] text-[#EDEDED] placeholder-[#6B6B73] transition-colors duration-150";

const TEXTAREA_CLASS =
  "w-full rounded-lg bg-[#18181B] border border-white/[0.08] hover:border-white/[0.16] focus:border-[#FE7733]/60 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FE7733]/30 p-3 text-[13px] text-[#EDEDED] placeholder-[#6B6B73] leading-relaxed transition-colors duration-150";

const LABEL_CLASS = "block text-[12px] text-[#A1A1A6] mb-2";

const BTN_PRIMARY =
  "h-9 px-4 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] active:scale-[0.98] disabled:bg-[#232326] disabled:text-[#6B6B73] disabled:border disabled:border-white/[0.06] disabled:pointer-events-none text-[#111113] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-[background-color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

const BTN_OFFWHITE =
  "h-9 px-4 rounded-lg bg-[#EDEDED] hover:bg-white active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none text-[#111113] text-[13px] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] inline-flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-[background-color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

const BTN_SECONDARY =
  "h-9 px-4 rounded-lg bg-[#18181B] hover:bg-[#232326] border border-white/[0.08] hover:border-white/[0.16] active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none text-[#EDEDED] text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-[background-color,border-color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

function personalizePreview(value) {
  return String(value ?? "").replace(/\{\{\s*first_name\s*\}\}/gi, "Alex");
}

function buildPreviewHtml(draft, brand, logoUrl = "https://www.0machine.com/logo.png") {
  const b = normalizeBrandProfile(brand || {});
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const pers = personalizePreview;
  const paragraphs = Array.isArray(draft?.bodyParagraphs)
    ? draft.bodyParagraphs
    : String(draft?.bodyParagraphs ?? "")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
  const pHtml = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 12px;font-size:13px;line-height:1.58;color:#CBD5E1;">${esc(pers(p)).replace(/\n/g, "<br/>")}</p>`
    )
    .join("");
  const ceoSignatureHtml = b.showCeoSignature
    ? `<p style="margin:18px 0 0;padding-top:12px;border-top:1px solid #27272A;font-size:11px;line-height:1.5;color:#85858B;">
        ${b.ceoSignoff ? `${esc(b.ceoSignoff)}<br/>` : ""}
        <span style="font-style:italic;font-weight:600;font-size:12px;color:#E4E4E7;">${esc(b.ceoName)}</span>${b.ceoTitle ? ` <span style="color:#6B6B73;">&middot; ${esc(b.ceoTitle)}</span>` : ""}${b.ceoNote ? `<br/><span style="font-size:10px;color:#6B6B73;">${esc(b.ceoNote)}</span>` : ""}
      </p>`
    : "";
  const addressLine = [b.addressLine1, b.addressLine2].filter(Boolean).join(", ");
  const phonePart = b.supportPhone ? ` &middot; ${esc(b.supportPhone)}` : "";

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="margin:0;padding:18px;background:#0F0F11;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F8FAFC;">
  <div style="max-width:520px;margin:0 auto;background:#18181B;border:1px solid rgba(255,255,255,0.08);border-radius:14px;overflow:hidden;">
    <div style="padding:16px 22px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;align-items:center;">
      <img src="${esc(logoUrl)}" alt="${esc(b.brandName)}" height="24" style="display:block;height:24px;width:auto;border:0;" />
      <span style="font-size:9px;font-weight:700;letter-spacing:0.08em;color:#FE7733;background:rgba(254,119,51,0.12);border:1px solid rgba(254,119,51,0.28);padding:3px 8px;border-radius:999px;text-transform:uppercase;">${esc(pers(draft?.badge || "0Machine"))}</span>
    </div>
    <div style="padding:22px 24px;">
      <h2 style="margin:0 0 12px;font-size:19px;line-height:1.25;font-weight:700;color:#FFFFFF;">${esc(pers(draft?.headline || draft?.subject || "Preview headline"))}</h2>
      ${pHtml || '<p style="color:#85858B;font-size:13px;">Write body paragraphs to preview them here</p>'}
      <div style="margin-top:18px;">
        <span style="display:inline-block;padding:10px 18px;background:#FE7733;color:#111113;font-weight:700;font-size:12px;border-radius:8px;">${esc(pers(draft?.ctaLabel || "Open 0Machine →"))}</span>
      </div>
      ${ceoSignatureHtml}
    </div>
    <div style="padding:15px 22px 18px;background:#111113;border-top:1px solid rgba(255,255,255,0.08);text-align:center;">
      <p style="margin:0 0 8px;font-size:11px;font-weight:600;color:#E4E4E7;"><span style="color:#FE7733;">&#9829;</span> ${esc(b.loveLine)}</p>
      <p style="margin:0 0 4px;font-size:10px;line-height:1.45;color:#71717A;"><strong style="color:#A1A1A6;">${esc(b.companyName)}</strong> &middot; ${esc(addressLine)}</p>
      <p style="margin:0 0 6px;font-size:10px;color:#71717A;">Questions? <span style="color:#FE7733;">${esc(b.supportEmail)}</span>${phonePart}</p>
      <p style="margin:0;font-size:10px;color:#52525B;">
        <span style="color:#71717A;text-decoration:underline;">Visit ${esc(b.brandName)}</span> &middot;
        <span style="color:#71717A;text-decoration:underline;">Privacy</span> &middot;
        <span style="color:#71717A;text-decoration:underline;">Terms</span> &middot;
        <span style="color:#71717A;text-decoration:underline;">Unsubscribe in 1 click</span>
      </p>
    </div>
  </div></body></html>`;
}

function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function StatusDot({ color = "muted" }) {
  const bg =
    color === "green"
      ? "bg-[#4CC38A]"
      : color === "orange"
      ? "bg-[#FE7733]"
      : color === "red"
      ? "bg-[#E5484D]"
      : "bg-[#6B6B73]";
  return <span className={`inline-block w-1.5 h-1.5 rounded-full flex-shrink-0 ${bg}`} aria-hidden="true" />;
}

function ToggleSwitch({ id, checked, onChange, label, accent = "orange" }) {
  const activeBg = accent === "orange" ? "bg-[#FE7733]" : "bg-[#EDEDED]";
  return (
    <label htmlFor={id} className="inline-flex items-center gap-2 text-[13px] text-[#EDEDED] cursor-pointer select-none">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 flex-shrink-0 rounded-full border border-white/[0.08] ${
          checked ? activeBg : "bg-[#27272A]"
        } transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/60 cursor-pointer`}
      >
        <span
          className={`pointer-events-none inline-block h-3.5 w-3.5 rounded-full mt-0.5 ${
            checked ? "translate-x-4 bg-[#111113]" : "translate-x-0.5 bg-[#A1A1A6]"
          } transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]`}
        />
      </button>
      <span>{label}</span>
    </label>
  );
}

function QuotaBar({ sent = 0, limit = 1000 }) {
  const pct = Math.min(100, Math.max(0, limit > 0 ? (sent / limit) * 100 : 0));
  return (
    <div className="h-[2px] w-full bg-white/[0.08] rounded-full overflow-hidden">
      <div
        className="h-full bg-[#FE7733] rounded-full"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function InboxPreviewFrame({ fromName, fromEmail, draft, brand, title, heightClass = "h-[460px]", className = "" }) {
  const subjectText = personalizePreview(draft?.subject || "Preview subject");
  const previewText = personalizePreview(draft?.previewText || "");
  const logoUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/logo.png`
      : "https://www.0machine.com/logo.png";
  const htmlDoc = useMemo(() => buildPreviewHtml(draft, brand, logoUrl), [draft, brand, logoUrl]);

  return (
    <div className={`rounded-xl overflow-hidden border border-white/[0.08] bg-[#0F0F11] flex flex-col ${className}`}>
      <div className="px-4 py-3 bg-[#141416] border-b border-white/[0.08] space-y-2 text-[12px]">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-[#85858B] w-14 flex-shrink-0">From</span>
          <span className="text-[#EDEDED] truncate">
            {fromName || "0Machine · Cut"}{" "}
            <span className="text-[#85858B] font-mono">&lt;{fromEmail || "0machine@cooldelo.com"}&gt;</span>
          </span>
        </div>
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-[#85858B] w-14 flex-shrink-0">To</span>
          <span className="text-[#A1A1A6] font-mono truncate">alex@woodshop.com</span>
        </div>
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-[#85858B] w-14 flex-shrink-0">Subject</span>
          <span className="text-[#EDEDED] font-medium truncate">{subjectText}</span>
        </div>
        {previewText && (
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-[#85858B] w-14 flex-shrink-0">Preview</span>
            <span className="text-[#85858B] truncate">{previewText}</span>
          </div>
        )}
      </div>
      <iframe
        title={title}
        srcDoc={htmlDoc}
        className={`w-full ${heightClass} border-0 bg-[#0F0F11] shrink-0`}
      />
    </div>
  );
}

export default function EmailStudioPanel({ accessToken, adminEmail, showNotification }) {
  const [subTab, setSubTab] = useState("overview");
  const [loading, setLoading] = useState(Boolean(accessToken));
  const [busyAction, setBusyAction] = useState("");
  const [data, setData] = useState({
    providers: [],
    flows: [],
    campaigns: [],
    abandonedCheckouts: [],
    contacts: [],
    contactsPagination: {
      page: 1,
      pageSize: 100,
      totalCount: 0,
      totalPages: 1,
      showingFrom: 0,
      showingTo: 0,
    },
    tags: ["past_buyer", "free_100_designs", "checkout_lead", "paid_customer"],
    tagCounts: [],
    segments: [],
    analytics: {
      overall: {
        sent: 0,
        opened: 0,
        clicked: 0,
        openRate: 0,
        clickRate: 0,
        attributedRevenueUsd: 0,
        attributedOrders: 0,
      },
      byFlow: {},
      byCampaign: {},
    },
    recentLogs: [],
    stats: {
      totalContacts: 0,
      subscribedContacts: 0,
      unsubscribedContacts: 0,
      pendingQueueCount: 0,
      dueQueueCount: 0,
      sentQueueCount: 0,
      failedQueueCount: 0,
      openCheckoutsCount: 0,
      recoveredCount: 0,
      recoveredRevenueUsd: 0,
    },
  });

  const isLocalPreview = !accessToken;

  const [autoDispatching, setAutoDispatching] = useState(false);
  const [dispatchStatus, setDispatchStatus] = useState("");
  const stopAutoDispatchRef = useRef(false);

  const [expandedFlowId, setExpandedFlowId] = useState("");
  const [enrollPanelFlowId, setEnrollPanelFlowId] = useState("");
  const [showFlowAdvanced, setShowFlowAdvanced] = useState(false);
  const [activeStepIdxByFlow, setActiveStepIdxByFlow] = useState({});
  const [enrollTag, setEnrollTag] = useState("past_buyer");
  const [enrollSendSpeed, setEnrollSendSpeed] = useState("warmup");
  const [enrollDailyCap, setEnrollDailyCap] = useState(200);
  const [enrollSplitDays, setEnrollSplitDays] = useState(25);
  const [enrollExitOnPaid, setEnrollExitOnPaid] = useState(true);
  const [enrollSmartSend, setEnrollSmartSend] = useState(true);
  const [campaignSmartSend, setCampaignSmartSend] = useState(true);
  const [showCampaignWizard, setShowCampaignWizard] = useState(false);
  const [campaignStep, setCampaignStep] = useState(1);
  const [campaignSendSpeed, setCampaignSendSpeed] = useState("warmup");
  const [showCampaignAdvanced, setShowCampaignAdvanced] = useState(false);
  const [showCampaignMore, setShowCampaignMore] = useState(false);
  const [showImportCsv, setShowImportCsv] = useState(false);
  const [showTechQueue, setShowTechQueue] = useState(false);
  const [settingsSubTab, setSettingsSubTab] = useState("providers");
  const [confirmBlastFlowId, setConfirmBlastFlowId] = useState("");
  const [confirmBlastCampaign, setConfirmBlastCampaign] = useState(false);
  const [flowAiPrompt, setFlowAiPrompt] = useState("");

  const [aiGoal, setAiGoal] = useState("Past-Buyer Launch Offer");
  const [aiLanguage, setAiLanguage] = useState("English");
  const [aiPrompt, setAiPrompt] = useState(
    "Write a warm 48-hour 25% off launch offer for our 4,000 past woodworking & laser design buyers introducing 0Machine Studio, Nesting, and LaserAI."
  );
  const [campaignDraft, setCampaignDraft] = useState({
    name: "Past Buyers VIP Offer",
    targetTag: "past_buyer",
    dailyCap: 200,
    splitDays: 25,
    badge: "VIP offer",
    subject: "A special thank-you gift for your workshop, {{first_name}}",
    previewText: "Make your own laser designs, nest plywood tight, and quote jobs fast.",
    headline: "We built 0Machine for makers like you",
    bodyText:
      "You bought designs from us before — thank you for being part of the community.\n\nInstead of buying ready-made files one by one, 0Machine lets you generate your own clean vectors, pack every sheet to stop wasting wood, and price every order with confidence.\n\nAs a returning maker, you can jump in today with our special launch rate.",
    ctaLabel: "Claim Returning-Maker Access →",
    ctaUrl: "https://www.0machine.com/#pricing",
  });
  const [testEmailTarget, setTestEmailTarget] = useState(adminEmail || "");

  const [csvText, setCsvText] = useState("");
  const [uploadedCsv, setUploadedCsv] = useState(null);
  const [importProgress, setImportProgress] = useState("");
  const [importTag, setImportTag] = useState("past_buyer");
  const [importMode, setImportMode] = useState("single");
  const [importGroupPrefix, setImportGroupPrefix] = useState("group");
  const [importGroupSize, setImportGroupSize] = useState(200);
  const [importMasterTag, setImportMasterTag] = useState("past_buyer");
  const [importCustomGroupNames, setImportCustomGroupNames] = useState({});
  const [importRangeStart, setImportRangeStart] = useState(1);
  const [importRangeEnd, setImportRangeEnd] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [contactTagFilter, setContactTagFilter] = useState("all");
  const [contactSegmentFilter, setContactSegmentFilter] = useState("");
  const [selectedContactId, setSelectedContactId] = useState("");
  const [agentOpen, setAgentOpen] = useState(false);
  const [contactPage, setContactPage] = useState(1);
  const [contactPageSize, setContactPageSize] = useState(100);
  const [contactPageInput, setContactPageInput] = useState("1");
  const [contactsLoading, setContactsLoading] = useState(false);
  const didMountContactsRef = useRef(false);
  const contactsQueryRef = useRef({ q: "", tag: "all", segment: "", page: 1, pageSize: 100 });

  const [providerDrafts, setProviderDrafts] = useState({});
  const [providerCsvNotice, setProviderCsvNotice] = useState({});
  const [expandedProviderId, setExpandedProviderId] = useState("aws_ses");
  const [brandDraft, setBrandDraft] = useState(() => ({ ...DEFAULT_EMAIL_BRAND }));

  const activeImport = useMemo(() => {
    if (uploadedCsv) return uploadedCsv;
    return parseContactsCsv(csvText);
  }, [uploadedCsv, csvText]);
  const plannedImport = useMemo(
    () =>
      buildContactImportGroups(activeImport.contacts, {
        mode: importMode,
        groupName: importTag,
        groupPrefix: importGroupPrefix,
        groupSize: importGroupSize,
        masterTag: importMasterTag,
        customGroupNames: importCustomGroupNames,
        rangeStart: importRangeStart,
        rangeEnd: Number(importRangeEnd) || 0,
      }),
    [
      activeImport.contacts,
      importMode,
      importTag,
      importGroupPrefix,
      importGroupSize,
      importMasterTag,
      importCustomGroupNames,
      importRangeStart,
      importRangeEnd,
    ]
  );
  const tagCountMap = useMemo(() => {
    const map = new Map();
    for (const item of data.tagCounts || []) {
      map.set(item.tag, item);
    }
    return map;
  }, [data.tagCounts]);
  const formatTagOption = useCallback(
    (tag) => {
      const info = tagCountMap.get(tag);
      return info ? `${tag} (${info.subscribed.toLocaleString()})` : tag;
    },
    [tagCountMap]
  );
  const effectiveTestEmail = testEmailTarget || adminEmail || "";

  const notify = useCallback(
    (msg, type = "success") => {
      if (showNotification) showNotification(msg, type);
    },
    [showNotification]
  );

  const loadData = useCallback(
    async (overrides = {}) => {
      if (!accessToken) {
        setLoading(false);
        return;
      }
      const q = overrides.q !== undefined ? overrides.q : contactsQueryRef.current.q;
      const tag = overrides.tag !== undefined ? overrides.tag : contactsQueryRef.current.tag;
      const segment =
        overrides.segment !== undefined ? overrides.segment : contactsQueryRef.current.segment;
      const page = overrides.page !== undefined ? overrides.page : contactsQueryRef.current.page;
      const pageSize =
        overrides.pageSize !== undefined ? overrides.pageSize : contactsQueryRef.current.pageSize;
      contactsQueryRef.current = { q, tag, segment, page, pageSize };

      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (segment) params.set("segment", segment);
        else if (tag && tag !== "all") params.set("tag", tag);
        params.set("page", String(page));
        params.set("pageSize", String(pageSize));
        const res = await fetch(`/api/admin/email?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load Email Studio");
        setData(json);
        if (json.contactsPagination) {
          const nextPage = json.contactsPagination.page || 1;
          contactsQueryRef.current = {
            ...contactsQueryRef.current,
            page: nextPage,
            pageSize: json.contactsPagination.pageSize || pageSize,
          };
          setContactPage(nextPage);
          setContactPageInput(String(nextPage));
        }
        const drafts = {};
        for (const p of json.providers || []) {
          drafts[p.id] = {
            enabled: p.enabled,
            isActive: p.isActive,
            priority: p.priority,
            dailyLimit: p.dailyLimit,
            fromEmail: p.fromEmail,
            fromName: p.fromName,
            replyTo: p.replyTo || "",
            publicConfig: { ...(p.publicConfig || {}) },
            secrets: {},
          };
        }
        setProviderDrafts(drafts);
        if (json.brand) {
          setBrandDraft(normalizeBrandProfile(json.brand));
        }
      } catch (err) {
        notify(err.message || "Could not load Email Studio", "error");
      } finally {
        setLoading(false);
      }
    },
    [accessToken, notify]
  );

  const loadContactsPage = useCallback(
    async (overrides = {}) => {
      if (!accessToken) return;
      const q = overrides.q !== undefined ? overrides.q : contactsQueryRef.current.q;
      const tag = overrides.tag !== undefined ? overrides.tag : contactsQueryRef.current.tag;
      const segment =
        overrides.segment !== undefined ? overrides.segment : contactsQueryRef.current.segment;
      const page = overrides.page !== undefined ? overrides.page : contactsQueryRef.current.page;
      const pageSize =
        overrides.pageSize !== undefined ? overrides.pageSize : contactsQueryRef.current.pageSize;
      contactsQueryRef.current = { q, tag, segment, page, pageSize };

      setContactsLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("contactsOnly", "1");
        if (q.trim()) params.set("q", q.trim());
        if (segment) params.set("segment", segment);
        else if (tag && tag !== "all") params.set("tag", tag);
        params.set("page", String(page));
        params.set("pageSize", String(pageSize));
        const res = await fetch(`/api/admin/email?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load contacts");
        const pagination = json.contactsPagination || {
          page,
          pageSize,
          totalCount: (json.contacts || []).length,
          totalPages: 1,
          showingFrom: (json.contacts || []).length ? 1 : 0,
          showingTo: (json.contacts || []).length,
        };
        const resolvedPage = pagination.page || 1;
        contactsQueryRef.current = {
          ...contactsQueryRef.current,
          page: resolvedPage,
          pageSize: pagination.pageSize || pageSize,
        };
        setData((prev) => ({
          ...prev,
          contacts: json.contacts || [],
          contactsPagination: pagination,
        }));
        setContactPage(resolvedPage);
        setContactPageInput(String(resolvedPage));
      } catch (err) {
        notify(err.message || "Could not load contacts page", "error");
      } finally {
        setContactsLoading(false);
      }
    },
    [accessToken, notify]
  );

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    const params = new URLSearchParams();
    params.set("page", "1");
    params.set("pageSize", String(contactsQueryRef.current.pageSize || 100));
    fetch(`/api/admin/email?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load Email Studio");
        return json;
      })
      .then((json) => {
        if (cancelled) return;
        setData(json);
        if (json.contactsPagination) {
          const nextPage = json.contactsPagination.page || 1;
          contactsQueryRef.current = {
            ...contactsQueryRef.current,
            page: nextPage,
            pageSize: json.contactsPagination.pageSize || 100,
          };
          setContactPage(nextPage);
          setContactPageInput(String(nextPage));
        }
        const drafts = {};
        for (const p of json.providers || []) {
          drafts[p.id] = {
            enabled: p.enabled,
            isActive: p.isActive,
            priority: p.priority,
            dailyLimit: p.dailyLimit,
            fromEmail: p.fromEmail,
            fromName: p.fromName,
            replyTo: p.replyTo || "",
            publicConfig: { ...(p.publicConfig || {}) },
            secrets: {},
          };
        }
        setProviderDrafts(drafts);
        if (json.brand) {
          setBrandDraft(normalizeBrandProfile(json.brand));
        }
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || "Could not load Email Studio", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, notify]);

  useEffect(() => {
    if (!didMountContactsRef.current) {
      didMountContactsRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      loadContactsPage({
        q: contactSearch,
        tag: contactsQueryRef.current.tag,
        segment: contactsQueryRef.current.segment,
        page: 1,
        pageSize: contactsQueryRef.current.pageSize,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [contactSearch, loadContactsPage]);

  const handleTagFilterSelect = (nextTag) => {
    setContactSegmentFilter("");
    setContactTagFilter(nextTag);
    setContactPage(1);
    setContactPageInput("1");
    loadContactsPage({
      q: contactSearch,
      tag: nextTag,
      segment: "",
      page: 1,
      pageSize: contactPageSize,
    });
  };

  const handleSegmentFilterSelect = (nextSeg) => {
    const resolvedSeg = contactSegmentFilter === nextSeg ? "" : nextSeg;
    setContactSegmentFilter(resolvedSeg);
    setContactTagFilter("all");
    setContactPage(1);
    setContactPageInput("1");
    loadContactsPage({
      q: contactSearch,
      tag: "all",
      segment: resolvedSeg,
      page: 1,
      pageSize: contactPageSize,
    });
  };

  const handlePageSizeSelect = (nextSizeRaw) => {
    const nextSize = Math.max(25, Math.min(200, Math.floor(Number(nextSizeRaw) || 100)));
    setContactPageSize(nextSize);
    setContactPage(1);
    setContactPageInput("1");
    loadContactsPage({
      q: contactSearch,
      tag: contactTagFilter,
      segment: contactSegmentFilter,
      page: 1,
      pageSize: nextSize,
    });
  };

  const handleGoToContactPage = (targetPageRaw) => {
    const totalPages = Math.max(1, data.contactsPagination?.totalPages || 1);
    const parsed = Math.floor(Number(targetPageRaw));
    const safeTarget = Number.isFinite(parsed)
      ? Math.max(1, Math.min(totalPages, parsed))
      : contactPage;
    setContactPageInput(String(safeTarget));
    if (safeTarget === contactPage) return;
    loadContactsPage({
      q: contactSearch,
      tag: contactTagFilter,
      segment: contactSegmentFilter,
      page: safeTarget,
      pageSize: contactPageSize,
    });
  };

  const apiPost = async (url, payload) => {
    if (!accessToken) {
      notify("Sign in with your real Admin account to run live email actions", "error");
      return null;
    }
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error || `Request failed (${res.status})`);
    }
    return json;
  };

  const handleDispatchBatch = async () => {
    setBusyAction("dispatch");
    try {
      const res = await apiPost("/api/admin/email", { action: "dispatch_batch", batchSize: 25 });
      if (!res) return;
      notify(
        `Dispatched: ${res.sent} sent, ${res.failed} failed, ${res.skipped} skipped (${res.remainingDue} due remaining)`
      );
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleAutoSendAllDue = async () => {
    if (!accessToken) {
      notify("Sign in with your real Admin account to auto-send", "error");
      return;
    }
    stopAutoDispatchRef.current = false;
    setAutoDispatching(true);
    let totalSent = 0;
    let totalFailed = 0;
    let totalSkipped = 0;
    let stopped = false;
    try {
      for (let round = 0; round < 250; round += 1) {
        if (stopAutoDispatchRef.current) {
          stopped = true;
          break;
        }
        const res = await apiPost("/api/admin/email", { action: "dispatch_batch", batchSize: 25 });
        if (!res) break;
        totalSent += res.sent || 0;
        totalFailed += res.failed || 0;
        totalSkipped += res.skipped || 0;
        setDispatchStatus(
          `Round ${round + 1}: ${totalSent.toLocaleString()} sent · ${totalFailed.toLocaleString()} failed · ${(res.remainingDue || 0).toLocaleString()} due left`
        );
        if (!res.processed || res.remainingDue === 0) break;
      }
      notify(
        stopped
          ? `Stopped after ${totalSent.toLocaleString()} sent (${totalFailed} failed, ${totalSkipped} skipped)`
          : `Auto-send finished: ${totalSent.toLocaleString()} sent, ${totalFailed} failed, ${totalSkipped} skipped`
      );
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      stopAutoDispatchRef.current = false;
      setAutoDispatching(false);
    }
  };

  const handleSaveProvider = async (providerId) => {
    const draft = providerDrafts[providerId];
    if (!draft) return;
    setBusyAction(`save_${providerId}`);
    try {
      const res = await apiPost("/api/admin/email", {
        action: "save_provider",
        id: providerId,
        ...draft,
      });
      if (!res) return;
      notify(`${res.provider.displayName} settings saved and encrypted`);
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleTestProvider = async (providerId) => {
    setBusyAction(`test_${providerId}`);
    try {
      const res = await apiPost("/api/admin/email", {
        action: "test_provider",
        id: providerId,
        toEmail: effectiveTestEmail,
      });
      if (!res) return;
      notify(`Test email sent via ${res.provider} to ${res.toEmail}`);
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleCsvFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseContactsCsv(String(reader.result || ""));
      if (parsed.contacts.length === 0) {
        setUploadedCsv(null);
        notify("No valid email addresses found in that CSV file", "error");
        return;
      }
      setCsvText("");
      setImportCustomGroupNames({});
      if (parsed.contacts.length > 250) {
        setImportMode("split");
      }
      setUploadedCsv({
        fileName: file.name,
        fileSizeBytes: file.size,
        contacts: parsed.contacts,
        invalidCount: parsed.invalidCount,
        duplicateCount: parsed.duplicateCount,
      });
      notify(
        `Ready to import ${parsed.contacts.length.toLocaleString()} unique contacts from ${file.name}`
      );
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleProviderCsvUpload = (provider, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const currentDraft = providerDrafts[provider.id] || {
        enabled: provider.enabled,
        isActive: provider.isActive,
        priority: provider.priority,
        dailyLimit: provider.dailyLimit,
        fromEmail: provider.fromEmail,
        fromName: provider.fromName,
        replyTo: provider.replyTo || "",
        publicConfig: { ...(provider.publicConfig || {}) },
        secrets: {},
      };
      const parsed = parseProviderCredentialsCsv(
        String(reader.result || ""),
        provider.id,
        currentDraft.publicConfig?.region
      );
      if (!parsed.ok) {
        setProviderCsvNotice((prev) => ({
          ...prev,
          [provider.id]: { ok: false, text: parsed.error },
        }));
        notify(parsed.error, "error");
        return;
      }

      setProviderDrafts((prev) => ({
        ...prev,
        [provider.id]: {
          ...currentDraft,
          fromEmail: parsed.fromEmail || currentDraft.fromEmail,
          publicConfig: {
            ...(currentDraft.publicConfig || {}),
            ...(parsed.publicConfig || {}),
          },
          secrets: {
            ...(currentDraft.secrets || {}),
            ...(parsed.secrets || {}),
          },
        },
      }));
      setProviderCsvNotice((prev) => ({
        ...prev,
        [provider.id]: { ok: true, text: parsed.summary },
      }));
      notify(parsed.summary);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleImportContacts = async () => {
    const contacts = plannedImport.flatContacts;
    if (contacts.length === 0) {
      notify("Upload a CSV file or paste email rows first", "error");
      return;
    }
    const groupsCount = plannedImport.groups.length;
    const BATCH_SIZE = 400;
    let totalImported = 0;
    let totalDuplicates = activeImport.duplicateCount || 0;
    let totalInvalid = activeImport.invalidCount || 0;

    setBusyAction("import");
    setImportProgress(`Importing 0 / ${contacts.length.toLocaleString()}...`);
    try {
      for (let i = 0; i < contacts.length; i += BATCH_SIZE) {
        const batch = contacts.slice(i, i + BATCH_SIZE);
        const res = await apiPost("/api/admin/email", {
          action: "import_contacts",
          contacts: batch,
        });
        if (!res) return;
        totalImported += res.importedCount || 0;
        totalDuplicates += res.duplicateCount || 0;
        totalInvalid += res.invalidCount || 0;
        const done = Math.min(i + batch.length, contacts.length);
        setImportProgress(`Importing ${done.toLocaleString()} / ${contacts.length.toLocaleString()}...`);
      }
      notify(
        groupsCount > 1
          ? `Imported ${totalImported.toLocaleString()} contacts into ${groupsCount} named groups · skipped ${totalDuplicates.toLocaleString()} dup, ${totalInvalid.toLocaleString()} invalid`
          : `Imported ${totalImported.toLocaleString()} contacts into "${plannedImport.groups[0]?.name || normalizeTagName(importTag, "past_buyer")}" · skipped ${totalDuplicates.toLocaleString()} dup, ${totalInvalid.toLocaleString()} invalid`
      );
      setCsvText("");
      setUploadedCsv(null);
      setImportCustomGroupNames({});
      await loadData();
    } catch (err) {
      notify(
        totalImported > 0
          ? `Imported ${totalImported.toLocaleString()} before error: ${err.message}`
          : err.message,
        "error"
      );
    } finally {
      setImportProgress("");
      setBusyAction("");
    }
  };

  const handleToggleFlow = async (flow) => {
    setBusyAction(`flow_toggle_${flow.id}`);
    try {
      const res = await apiPost("/api/admin/email", {
        action: "save_flow",
        id: flow.id,
        enabled: !flow.enabled,
      });
      if (!res) return;
      notify(`${flow.name} is now ${!flow.enabled ? "active" : "paused"}`);
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveFlowSteps = async (flow) => {
    setBusyAction(`flow_save_${flow.id}`);
    try {
      const res = await apiPost("/api/admin/email", {
        action: "save_flow",
        id: flow.id,
        steps: flow.steps,
      });
      if (!res) return;
      notify(`Saved edits for ${flow.name}`);
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleEnrollFlow = async (flowId, { blastAll = false } = {}) => {
    setBusyAction(blastAll ? `enroll_all_${flowId}` : `enroll_${flowId}`);
    try {
      const res = await apiPost("/api/admin/email", {
        action: "enroll_flow",
        flowId,
        tag: blastAll ? "all" : enrollTag,
        dailyCap: blastAll ? 50000 : Number(enrollDailyCap) || 200,
        splitDays: blastAll ? 0 : Number(enrollSplitDays) || 0,
        exitOnPaid: enrollExitOnPaid,
        smartSendHours: enrollSmartSend ? 24 : 0,
      });
      if (!res) return;
      setConfirmBlastFlowId("");
      notify(
        blastAll
          ? `Queued ALL ${res.contactsCount.toLocaleString()} contacts at once (${res.queuedRows.toLocaleString()} emails)`
          : `Enrolled ${res.contactsCount.toLocaleString()} contacts (${res.queuedRows.toLocaleString()} emails queued over ~${res.estimatedDays} days at ${res.dailyCap}/day)`
      );
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleAiRewriteFlowStep = async (flow, stepIdx) => {
    if (!flowAiPrompt.trim()) {
      notify("Enter rewrite instructions for Groq first", "error");
      return;
    }
    setBusyAction(`ai_step_${flow.id}_${stepIdx}`);
    try {
      const res = await apiPost("/api/admin/email/ai-write", {
        goal: `${flow.name} — Step ${stepIdx + 1}`,
        language: "English",
        prompt: flowAiPrompt,
      });
      if (!res?.draft) return;
      const nextFlows = data.flows.map((f) => {
        if (f.id !== flow.id) return f;
        const nextSteps = [...(f.steps || [])];
        nextSteps[stepIdx] = { ...nextSteps[stepIdx], ...res.draft };
        return { ...f, steps: nextSteps };
      });
      setData((prev) => ({ ...prev, flows: nextFlows }));
      setFlowAiPrompt("");
      notify(`Draft updated via ${res.model} — save flow to keep changes`);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleGenerateCampaignWithGroq = async () => {
    if (!aiPrompt.trim()) {
      notify("Describe the email offer first", "error");
      return;
    }
    setBusyAction("ai_campaign");
    try {
      const res = await apiPost("/api/admin/email/ai-write", {
        goal: aiGoal,
        language: aiLanguage,
        audience: `0Machine contacts tagged "${campaignDraft.targetTag}"`,
        prompt: aiPrompt,
      });
      if (!res?.draft) return;
      setCampaignDraft((prev) => ({
        ...prev,
        badge: res.draft.badge,
        subject: res.draft.subject,
        previewText: res.draft.previewText,
        headline: res.draft.headline,
        bodyText: (res.draft.bodyParagraphs || []).join("\n\n"),
        ctaLabel: res.draft.ctaLabel,
        ctaUrl: res.draft.ctaUrl,
      }));
      notify(`Email draft generated via ${res.model}`);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleSendDraftTest = async (draftObj) => {
    setBusyAction("send_test");
    try {
      const paragraphs = Array.isArray(draftObj.bodyParagraphs)
        ? draftObj.bodyParagraphs
        : String(draftObj.bodyText || "")
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean);
      const res = await apiPost("/api/admin/email", {
        action: "send_test_email",
        toEmail: effectiveTestEmail,
        draft: { ...draftObj, bodyParagraphs: paragraphs },
        brand: brandDraft,
      });
      if (!res) return;
      notify(`Test email sent via ${res.provider} to ${res.toEmail}`);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveBrandSettings = async () => {
    setBusyAction("save_brand");
    try {
      const res = await apiPost("/api/admin/email", {
        action: "save_brand_settings",
        brand: brandDraft,
      });
      if (!res) return;
      if (res.brand) {
        setBrandDraft(normalizeBrandProfile(res.brand));
      }
      notify("Company footer and CEO signature saved for all marketing emails");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleCreateAndQueueCampaign = async ({ blastAll = false } = {}) => {
    if (!campaignDraft.subject.trim() || !campaignDraft.bodyText.trim()) {
      notify("Subject and body are required before queueing", "error");
      return;
    }
    setBusyAction(blastAll ? "blast_campaign" : "create_campaign");
    try {
      const paragraphs = String(campaignDraft.bodyText || "")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
      const created = await apiPost("/api/admin/email", {
        action: "create_campaign",
        name: blastAll ? `${campaignDraft.name} (All at once)` : campaignDraft.name,
        targetTag: blastAll ? "all" : campaignDraft.targetTag,
        subject: campaignDraft.subject,
        previewText: campaignDraft.previewText,
        badge: campaignDraft.badge,
        headline: campaignDraft.headline,
        bodyParagraphs: paragraphs,
        ctaLabel: campaignDraft.ctaLabel,
        ctaUrl: campaignDraft.ctaUrl,
      });
      if (!created?.campaign?.id) return;

      const queued = await apiPost("/api/admin/email", {
        action: "queue_campaign",
        campaignId: created.campaign.id,
        dailyCap: blastAll ? 50000 : Number(campaignDraft.dailyCap) || 200,
        splitDays: blastAll ? 0 : Number(campaignDraft.splitDays) || 0,
        smartSendHours: campaignSmartSend ? 24 : 0,
      });
      if (!queued) return;
      setConfirmBlastCampaign(false);
      setShowCampaignWizard(false);
      setCampaignStep(1);
      notify(
        blastAll
          ? `Queued ALL ${queued.totalRecipients.toLocaleString()} contacts for immediate blast (no split)`
          : `Campaign queued for ${queued.totalRecipients.toLocaleString()} contacts (~${queued.estimatedDays} days at ${queued.dailyCap}/day)`
      );
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleUpdateContactStatus = async (id, status) => {
    try {
      const res = await apiPost("/api/admin/email", { action: "update_contact_status", id, status });
      if (!res) return;
      notify(`Contact marked ${status}`);
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleDeleteContact = async (id) => {
    try {
      const res = await apiPost("/api/admin/email", { action: "delete_contact", id });
      if (!res) return;
      notify("Contact deleted");
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleExecuteEmailAgentAction = async (action) => {
    if (!action?.type) return;
    if (action.type === "create_and_queue_campaign") {
      const created = await apiPost("/api/admin/email", {
        action: "create_campaign",
        name: action.name,
        targetTag: action.targetTag,
        subject: action.subject,
        previewText: action.previewText,
        badge: action.badge,
        headline: action.headline,
        bodyParagraphs: action.bodyParagraphs,
        ctaLabel: action.ctaLabel,
        ctaUrl: action.ctaUrl,
      });
      if (!created?.campaign?.id) {
        throw new Error("Could not create campaign draft");
      }
      const queued = await apiPost("/api/admin/email", {
        action: "queue_campaign",
        campaignId: created.campaign.id,
        dailyCap: Number(action.dailyCap) || 200,
        splitDays: Number(action.splitDays) || 0,
        smartSendHours: action.smartSendHours !== undefined ? Number(action.smartSendHours) : 24,
      });
      if (!queued) throw new Error("Could not queue campaign");
      notify(
        `Campaign queued for ${queued.totalRecipients.toLocaleString()} contacts (~${queued.estimatedDays} days)`
      );
      await loadData();
      return;
    }

    if (action.type === "enroll_flow") {
      const res = await apiPost("/api/admin/email", {
        action: "enroll_flow",
        flowId: action.flowId,
        tag: action.tag || "all",
        dailyCap: Number(action.dailyCap) || 200,
        splitDays: Number(action.splitDays) || 0,
        exitOnPaid: action.exitOnPaid !== false,
        smartSendHours: action.smartSendHours !== undefined ? Number(action.smartSendHours) : 24,
      });
      if (!res) throw new Error("Could not enroll flow");
      notify(
        `Enrolled ${res.contactsCount.toLocaleString()} contacts (${res.queuedRows.toLocaleString()} emails queued)`
      );
      await loadData();
      return;
    }

    if (action.type === "update_flow_step") {
      const res = await apiPost("/api/admin/email", {
        action: "update_flow_step",
        flowId: action.flowId,
        stepIndex: action.stepIndex,
        patch: action.patch,
      });
      if (!res) throw new Error("Could not update flow step");
      notify(`Updated ${action.flowId} · Email ${action.stepIndex + 1}`);
      await loadData();
      return;
    }

    if (action.type === "send_test_email") {
      const res = await apiPost("/api/admin/email", {
        action: "send_test_email",
        toEmail: effectiveTestEmail,
        draft: action.draft,
        brand: brandDraft,
      });
      if (!res) throw new Error("Could not send test email");
      notify(`Test email sent via ${res.provider} to ${res.toEmail}`);
      return;
    }

    throw new Error(`Unsupported agent action: ${action.type}`);
  };

  const activeProvider = useMemo(
    () => data.providers.find((p) => p.isActive) || data.providers.find((p) => p.enabled) || null,
    [data.providers]
  );

  const senderConfiguredCount = useMemo(
    () => data.providers.filter((p) => p.isConfigured).length,
    [data.providers]
  );

  const campaignPreviewDraft = useMemo(
    () => ({
      badge: campaignDraft.badge,
      subject: campaignDraft.subject,
      previewText: campaignDraft.previewText,
      headline: campaignDraft.headline,
      bodyParagraphs: campaignDraft.bodyText,
      ctaLabel: campaignDraft.ctaLabel,
    }),
    [campaignDraft]
  );

  const brandPreviewSample = useMemo(
    () => ({
      badge: "Workshop update",
      subject: "Welcome to your smarter laser workshop, {{first_name}}",
      previewText: "A quick note from our founder + your new 0Machine tools.",
      headline: "Built by makers, for your workshop",
      bodyParagraphs: [
        "Hi {{first_name}},",
        "We built 0Machine to save you hours on nesting, laser vectors, and job quotes — so you can spend more time cutting and less time fixing files.",
        "If you ever need help with your machine setup or materials, just hit reply. Our team reads every single email.",
      ],
      ctaLabel: "Open 0Machine Studio →",
    }),
    []
  );

  const activeFromName = activeProvider?.fromName || "0Machine · Cut";
  const activeFromEmail = activeProvider?.fromEmail || "0machine@cooldelo.com";
  const sentToday = activeProvider?.sentToday ?? 0;
  const dailyLimit = activeProvider?.dailyLimit ?? 50000;

  return (
    <div className="space-y-6">
      {/* Compact Studio Status Bar (no duplicate title or Refresh button) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#A1A1A6]">
          <StatusDot color={activeProvider?.isConfigured ? "green" : "orange"} />
          <span className="text-[#EDEDED] font-medium">
            {activeProvider ? activeProvider.displayName : "AWS SES"}
          </span>
          <span className="text-[#6B6B73]">·</span>
          <span className="font-mono text-[12px] text-[#85858B] tabular-nums">
            {activeProvider?.isConfigured ? "Active sender" : "Not configured"}
          </span>
          <span className="text-[#6B6B73]">·</span>
          <span className="font-mono text-[12px] text-[#85858B] tabular-nums">
            {senderConfiguredCount} of {data.providers.length || 6} providers ready
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="w-44 space-y-1">
            <div className="flex items-center justify-between text-[12px] font-mono tabular-nums">
              <span className="text-[#85858B]">Today</span>
              <span className="text-[#EDEDED]">
                {sentToday.toLocaleString()} / {dailyLimit.toLocaleString()}
              </span>
            </div>
            <QuotaBar sent={sentToday} limit={dailyLimit} />
          </div>
          <button
            type="button"
            onClick={() => setAgentOpen(true)}
            className={BTN_SECONDARY}
          >
            <Bot size={16} strokeWidth={1.5} className="text-[#A1A1A6]" />
            Email Agent
          </button>
          {!(subTab === "campaigns" && showCampaignWizard) && (
            <button
              type="button"
              onClick={() => {
                setSubTab("campaigns");
                setShowCampaignWizard(true);
                setCampaignStep(1);
              }}
              className={BTN_PRIMARY}
            >
              + New Campaign
            </button>
          )}
        </div>
      </div>

      {isLocalPreview && (
        <div className="bg-[#18181B] border border-white/[0.08] rounded-xl px-4 py-3 text-[13px] text-[#A1A1A6] flex items-center gap-3">
          <AlertTriangle size={16} strokeWidth={1.5} className="text-[#FE7733] flex-shrink-0" />
          <span>
            Preview mode — sign in with your Admin account to load live contacts, save encrypted API keys, run Groq, or send emails
          </span>
        </div>
      )}

      {/* Quiet Underline Sub-tab Bar */}
      <nav aria-label="Email Studio sections" className="flex flex-wrap items-center gap-6 border-b border-white/[0.08]">
        {SUB_TABS.map((t) => {
          const active = subTab === t.id;
          const count =
            t.countKey === "flows"
              ? data.flows.length || 3
              : t.countKey === "providers"
              ? data.providers.length || 6
              : null;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`relative pb-3 text-[13px] font-medium inline-flex items-center gap-2 rounded-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 ${EASE_CLASS} ${
                active ? "text-[#EDEDED]" : "text-[#85858B] hover:text-[#A1A1A6]"
              }`}
            >
              <span>{t.label}</span>
              {count !== null && (
                <span className="font-mono text-[12px] text-[#6B6B73] tabular-nums">{count}</span>
              )}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#FE7733] rounded-full"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* ==================================== */}
      {/* 1. DASHBOARD                         */}
      {/* ==================================== */}
      {subTab === "overview" && (
        <div className="space-y-6">
          {/* 4 Calm Business KPIs (Mailchimp/Klaviyo style) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="text-[12px] text-[#85858B]">Audience</div>
              <div className="text-[28px] leading-none font-medium tabular-nums text-[#EDEDED]">
                {data.stats.subscribedContacts.toLocaleString()}
              </div>
              <div className="text-[12px] text-[#85858B] tabular-nums">
                {data.stats.unsubscribedContacts.toLocaleString()} unsubscribed
              </div>
            </div>

            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="text-[12px] text-[#85858B]">Open rate</div>
              <div className="text-[28px] leading-none font-medium tabular-nums text-[#EDEDED]">
                {Number(data.analytics?.overall?.openRate || 0).toFixed(1)}%
              </div>
              <div className="text-[12px] text-[#85858B] tabular-nums">
                {(data.analytics?.overall?.opened || 0).toLocaleString()} / {(data.analytics?.overall?.sent || 0).toLocaleString()} opened
              </div>
            </div>

            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="text-[12px] text-[#85858B]">Click rate</div>
              <div className="text-[28px] leading-none font-medium tabular-nums text-[#FE7733]">
                {Number(data.analytics?.overall?.clickRate || 0).toFixed(1)}%
              </div>
              <div className="text-[12px] text-[#85858B] tabular-nums">
                {(data.analytics?.overall?.clicked || 0).toLocaleString()} clicks
              </div>
            </div>

            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="text-[12px] text-[#85858B]">Revenue</div>
              <div className="text-[28px] leading-none font-medium tabular-nums text-[#4CC38A]">
                ${(
                  Number(data.analytics?.overall?.attributedRevenueUsd || 0) +
                  Number(data.stats.recoveredRevenueUsd || 0)
                ).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-[12px] text-[#85858B] tabular-nums">
                {data.analytics?.overall?.attributedOrders || 0} email orders · {data.stats.recoveredCount} recovered carts
              </div>
            </div>
          </div>

          {/* Single Calm Action Bar ("What to do next") */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <StatusDot color={data.stats.dueQueueCount > 0 ? "orange" : "green"} />
                <h4 className="text-[15px] font-medium text-[#EDEDED]">
                  {data.stats.dueQueueCount > 0
                    ? `${data.stats.dueQueueCount.toLocaleString()} emails ready to send`
                    : "All caught up"}
                </h4>
              </div>
              <p className="text-[13px] text-[#A1A1A6]">
                Daily auto-send runs at <span className="font-mono text-[#EDEDED]">14:00 UTC</span> · {data.stats.sentQueueCount.toLocaleString()} sent total · {data.stats.pendingQueueCount.toLocaleString()} scheduled
              </p>
              {dispatchStatus && (
                <p className="text-[12px] font-mono text-[#4CC38A] pt-1 tabular-nums">{dispatchStatus}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => setAgentOpen(true)}
                className={BTN_SECONDARY}
              >
                <Bot size={16} strokeWidth={1.5} className="text-[#A1A1A6]" />
                Ask Email Agent
              </button>
              {autoDispatching ? (
                <button
                  type="button"
                  onClick={() => {
                    stopAutoDispatchRef.current = true;
                  }}
                  className={BTN_SECONDARY}
                >
                  Stop sending
                </button>
              ) : data.stats.dueQueueCount > 0 ? (
                <button
                  type="button"
                  onClick={handleAutoSendAllDue}
                  className={BTN_PRIMARY}
                >
                  <Play size={16} strokeWidth={1.5} />
                  Send {data.stats.dueQueueCount.toLocaleString()} due now
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSubTab("campaigns");
                    setShowCampaignWizard(true);
                    setCampaignStep(1);
                  }}
                  className={BTN_PRIMARY}
                >
                  + New Campaign
                </button>
              )}
            </div>
          </div>

          {/* Quiet Collapsible Technical Queue & Abandoned Checkouts */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setShowTechQueue((v) => !v)}
              className="inline-flex items-center gap-2 text-[13px] text-[#85858B] hover:text-[#EDEDED] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 rounded-sm transition-colors duration-150"
            >
              {showTechQueue ? (
                <ChevronUp size={16} strokeWidth={1.5} />
              ) : (
                <ChevronDown size={16} strokeWidth={1.5} />
              )}
              {showTechQueue ? "Hide" : "Show"} queue &amp; abandoned checkouts ({data.stats.pendingQueueCount.toLocaleString()} pending · {data.stats.openCheckoutsCount} open carts)
            </button>

            {showTechQueue && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleDispatchBatch}
                    disabled={busyAction === "dispatch" || autoDispatching}
                    className={BTN_SECONDARY}
                  >
                    <Send size={16} strokeWidth={1.5} className="text-[#85858B]" />
                    {busyAction === "dispatch" ? "Sending..." : "Dispatch batch (25)"}
                  </button>
                  {!autoDispatching && (
                    <button
                      type="button"
                      onClick={handleAutoSendAllDue}
                      className={BTN_SECONDARY}
                    >
                      <Play size={16} strokeWidth={1.5} className="text-[#85858B]" />
                      Auto-send all due
                    </button>
                  )}
                </div>

          {/* Abandoned Checkouts Table */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <h4 className="text-[15px] font-medium text-[#EDEDED]">Recent abandoned checkouts</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[12px] text-[#85858B]">
                    <th className="py-2 pr-4 font-normal">Email</th>
                    <th className="py-2 pr-4 font-normal">Plan</th>
                    <th className="py-2 pr-4 font-normal text-right">Value</th>
                    <th className="py-2 pr-4 font-normal">Status</th>
                    <th className="py-2 font-normal text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.abandonedCheckouts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[13px] text-[#85858B]">
                        No abandoned Stripe checkouts recorded yet — new attempts are tracked automatically
                      </td>
                    </tr>
                  ) : (
                    data.abandonedCheckouts.map((ch) => (
                      <tr key={ch.id} className="text-[#EDEDED] hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-mono text-[12px]">{ch.email}</td>
                        <td className="py-3 pr-4 text-[#A1A1A6]">{ch.plan_key}</td>
                        <td className="py-3 pr-4 font-mono text-[12px] text-right tabular-nums">
                          ${Number(ch.amount_usd || 0).toFixed(2)}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center gap-2 text-[12px] text-[#A1A1A6] capitalize">
                            <StatusDot
                              color={
                                ch.status === "recovered"
                                  ? "green"
                                  : ch.status === "open"
                                  ? "orange"
                                  : "muted"
                              }
                            />
                            {ch.status}
                          </span>
                        </td>
                        <td className="py-3 text-[#85858B] text-[12px] font-mono text-right tabular-nums">
                          {new Date(ch.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Send Queue Activity Table */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <h4 className="text-[15px] font-medium text-[#EDEDED]">Recent send queue activity</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[12px] text-[#85858B]">
                    <th className="py-2 pr-4 font-normal">Recipient</th>
                    <th className="py-2 pr-4 font-normal">Source</th>
                    <th className="py-2 pr-4 font-normal">Subject</th>
                    <th className="py-2 pr-4 font-normal">Provider</th>
                    <th className="py-2 pr-4 font-normal">Status</th>
                    <th className="py-2 font-normal text-right">Scheduled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.recentLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[13px] text-[#85858B]">
                        Queue is empty — import your contacts and enroll them in a flow or campaign
                      </td>
                    </tr>
                  ) : (
                    data.recentLogs.map((log) => (
                      <tr key={log.id} className="text-[#EDEDED] hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-mono text-[12px]">{log.to_email}</td>
                        <td className="py-3 pr-4 text-[#A1A1A6] text-[12px]">{log.source_type}</td>
                        <td className="py-3 pr-4 max-w-[264px] truncate text-[#A1A1A6]">{log.subject}</td>
                        <td className="py-3 pr-4 font-mono text-[12px] text-[#85858B]">{log.provider_used || "—"}</td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center gap-2 text-[12px] text-[#A1A1A6] capitalize">
                            <StatusDot
                              color={
                                log.status === "sent"
                                  ? "green"
                                  : log.status === "failed"
                                  ? "red"
                                  : log.status === "cancelled"
                                  ? "muted"
                                  : "orange"
                              }
                            />
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3 text-[#85858B] text-[12px] font-mono text-right tabular-nums">
                          {new Date(log.scheduled_for).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================== */}
      {/* 2. READY-MADE FLOWS                  */}
      {/* ==================================== */}
      {subTab === "flows" && (
        <div className="space-y-4">
          {data.flows.length === 0 && !loading && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-8 text-center text-[13px] text-[#85858B]">
              Sign in as Admin to inspect and edit the seeded flows (Past Buyers Launch, Abandoned Checkout Recovery, Welcome Onboarding)
            </div>
          )}

          {data.flows.map((flow) => {
            const expanded = expandedFlowId === flow.id;
            const steps = Array.isArray(flow.steps) ? flow.steps : [];
            const activeStepIdx = Math.min(activeStepIdxByFlow[flow.id] || 0, Math.max(0, steps.length - 1));
            const activeStep = steps[activeStepIdx] || {};
            const flowStats = data.analytics?.byFlow?.[flow.id] || null;

            return (
              <div key={flow.id} className="bg-[#111113] border border-white/[0.08] rounded-xl overflow-hidden">
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <StatusDot color={flow.enabled ? "green" : "muted"} />
                      <h4 className="text-[15px] font-medium text-[#EDEDED]">{flow.name}</h4>
                      <span className="text-[12px] font-mono text-[#85858B] tabular-nums">
                        {flow.enabled ? "Active" : "Paused"} · {steps.length} emails · {flow.trigger_type}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#A1A1A6] max-w-2xl pl-4">{flow.description}</p>
                    {flowStats && flowStats.sent > 0 && (
                      <div className="flex flex-wrap items-center gap-3 pl-4 pt-1 text-[12px] font-mono tabular-nums text-[#85858B]">
                        <span>{flowStats.sent.toLocaleString()} sent</span>
                        <span>Open <strong className="text-[#EDEDED] font-medium">{flowStats.openRate.toFixed(1)}%</strong></span>
                        <span>Click <strong className="text-[#FE7733] font-medium">{flowStats.clickRate.toFixed(1)}%</strong></span>
                        <span className="text-[#4CC38A]">${flowStats.attributedRevenueUsd.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleFlow(flow)}
                      disabled={busyAction === `flow_toggle_${flow.id}`}
                      className={flow.enabled ? BTN_SECONDARY : BTN_OFFWHITE}
                    >
                      {flow.enabled ? "Pause" : "Enable"}
                    </button>
                    {flow.trigger_type === "manual_enroll" && (
                      <button
                        type="button"
                        onClick={() => {
                          setEnrollPanelFlowId(enrollPanelFlowId === flow.id ? "" : flow.id);
                          setConfirmBlastFlowId("");
                        }}
                        className={enrollPanelFlowId === flow.id ? BTN_SECONDARY : BTN_PRIMARY}
                      >
                        {enrollPanelFlowId === flow.id ? "Close" : "Enroll audience"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedFlowId(expanded ? "" : flow.id)}
                      aria-label={expanded ? `Collapse ${flow.name}` : `Expand ${flow.name}`}
                      aria-expanded={expanded}
                      className={BTN_SECONDARY}
                    >
                      {expanded ? "Hide emails" : "Edit emails"}
                    </button>
                  </div>
                </div>

                {enrollPanelFlowId === flow.id && flow.trigger_type === "manual_enroll" && (
                  <div className="border-t border-white/[0.08] px-5 py-4 bg-[#0D0D0F] space-y-3">
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="w-60">
                        <label htmlFor={`enroll-aud-${flow.id}`} className={LABEL_CLASS}>Who should get this flow?</label>
                        <select
                          id={`enroll-aud-${flow.id}`}
                          value={enrollTag}
                          onChange={(e) => setEnrollTag(e.target.value)}
                          className={INPUT_CLASS}
                        >
                          <option value="all">
                            All subscribed ({data.stats.subscribedContacts.toLocaleString()})
                          </option>
                          {(data.segments || []).length > 0 && (
                            <optgroup label="Smart segments">
                              {data.segments.map((seg) => (
                                <option key={seg.id} value={`${SEGMENT_PREFIX}${seg.id}`}>
                                  {seg.label} ({(seg.count || 0).toLocaleString()})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Tags">
                            {data.tags.map((t) => (
                              <option key={t} value={t}>
                                {formatTagOption(t)}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                      <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#18181B] p-1 gap-1 h-9 items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setEnrollSendSpeed("warmup");
                            setConfirmBlastFlowId("");
                          }}
                          className={`h-7 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
                            enrollSendSpeed === "warmup"
                              ? "bg-[#27272A] text-[#EDEDED]"
                              : "text-[#85858B] hover:text-[#EDEDED]"
                          }`}
                        >
                          Safe warmup ({enrollDailyCap}/day)
                        </button>
                        <button
                          type="button"
                          onClick={() => setEnrollSendSpeed("all")}
                          className={`h-7 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
                            enrollSendSpeed === "all"
                              ? "bg-[#27272A] text-[#EDEDED]"
                              : "text-[#85858B] hover:text-[#EDEDED]"
                          }`}
                        >
                          All at once
                        </button>
                      </div>
                      {enrollSendSpeed === "all" && confirmBlastFlowId === flow.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEnrollFlow(flow.id, { blastAll: true })}
                            disabled={busyAction === `enroll_all_${flow.id}`}
                            className="h-9 px-4 rounded-lg bg-[#E5484D] hover:bg-[#ee5b60] text-white text-[13px] font-medium cursor-pointer"
                          >
                            {busyAction === `enroll_all_${flow.id}` ? "Queueing..." : "Confirm send all"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmBlastFlowId("")}
                            className={BTN_SECONDARY}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (enrollSendSpeed === "all") setConfirmBlastFlowId(flow.id);
                            else handleEnrollFlow(flow.id);
                          }}
                          disabled={busyAction === `enroll_${flow.id}` || busyAction === `enroll_all_${flow.id}`}
                          className={BTN_PRIMARY}
                        >
                          {busyAction === `enroll_${flow.id}` ? "Starting..." : "Start flow"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowFlowAdvanced((v) => !v)}
                        className="text-[12px] text-[#85858B] hover:text-[#EDEDED] underline cursor-pointer ml-auto"
                      >
                        {showFlowAdvanced ? "Hide advanced" : "Advanced"}
                      </button>
                    </div>
                    {showFlowAdvanced && (
                      <div className="flex flex-wrap items-end gap-4 pt-3 border-t border-white/[0.06]">
                        <div className="w-28">
                          <label htmlFor={`flow-split-${flow.id}`} className={LABEL_CLASS}>Split days</label>
                          <input
                            id={`flow-split-${flow.id}`}
                            type="number"
                            min={0}
                            max={365}
                            value={enrollSplitDays}
                            onChange={(e) => {
                              const days = Math.max(0, Math.min(365, Math.round(Number(e.target.value) || 0)));
                              setEnrollSplitDays(days);
                              if (days >= 1) {
                                const sample = data.stats.subscribedContacts > 0 ? data.stats.subscribedContacts : 5000;
                                setEnrollDailyCap(Math.max(1, Math.ceil(sample / days)));
                              }
                            }}
                            className={`${INPUT_CLASS} font-mono tabular-nums`}
                          />
                        </div>
                        <div className="w-28">
                          <label htmlFor={`flow-cap-${flow.id}`} className={LABEL_CLASS}>Daily cap</label>
                          <input
                            id={`flow-cap-${flow.id}`}
                            type="number"
                            min={1}
                            max={50000}
                            value={enrollDailyCap}
                            onChange={(e) => {
                              setEnrollSplitDays(0);
                              setEnrollDailyCap(Math.max(1, Number(e.target.value) || 200));
                            }}
                            className={`${INPUT_CLASS} font-mono tabular-nums`}
                          />
                        </div>
                        <label className="inline-flex items-center gap-2 h-9 text-[12px] text-[#A1A1A6] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={enrollExitOnPaid}
                            onChange={(e) => setEnrollExitOnPaid(e.target.checked)}
                            className="accent-[#FE7733]"
                          />
                          Smart Exit (stop if paid)
                        </label>
                        <label className="inline-flex items-center gap-2 h-9 text-[12px] text-[#A1A1A6] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={enrollSmartSend}
                            onChange={(e) => setEnrollSmartSend(e.target.checked)}
                            className="accent-[#FE7733]"
                          />
                          Smart Sending (24h)
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {expanded && steps.length > 0 && (
                  <div className="border-t border-white/[0.08] p-5 bg-[#0D0D0F] space-y-5">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono text-[#85858B] tabular-nums">
                      {steps.map((s, idx) => (
                        <span key={idx} className="inline-flex items-center gap-2">
                          <span className="px-2 py-1 rounded-md bg-[#18181B] border border-white/[0.08] text-[#A1A1A6]">
                            {idx === 0 && Number(s.delayHours || 0) === 0
                              ? "Immediate"
                              : `+${s.delayHours || 0}h`}
                          </span>
                          {idx < steps.length - 1 && <span className="text-[#52525B]">→</span>}
                        </span>
                      ))}
                      <span className="ml-2 text-[#4CC38A]">· Smart exit on paid</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {steps.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveStepIdxByFlow((p) => ({ ...p, [flow.id]: idx }))}
                          className={`h-8 px-3 rounded-lg text-[12px] font-mono tabular-nums cursor-pointer ${EASE_CLASS} ${
                            idx === activeStepIdx
                              ? "bg-[#232326] border border-[#FE7733]/50 text-[#EDEDED]"
                              : "bg-[#18181B] border border-white/[0.08] text-[#85858B] hover:text-[#EDEDED]"
                          }`}
                        >
                          Email {idx + 1} · +{s.delayHours}h
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                      <div className="space-y-4">
                        <div className="flex gap-2">
                          <label htmlFor={`ai-rewrite-${flow.id}`} className="sr-only">
                            Groq rewrite prompt
                          </label>
                          <input
                            id={`ai-rewrite-${flow.id}`}
                            type="text"
                            value={flowAiPrompt}
                            onChange={(e) => setFlowAiPrompt(e.target.value)}
                            placeholder="Describe how to rewrite this step"
                            className={INPUT_CLASS}
                          />
                          <button
                            type="button"
                            onClick={() => handleAiRewriteFlowStep(flow, activeStepIdx)}
                            disabled={busyAction === `ai_step_${flow.id}_${activeStepIdx}`}
                            className={`${BTN_OFFWHITE} flex-shrink-0`}
                          >
                            <PenLine size={16} strokeWidth={1.5} />
                            Rewrite
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <label htmlFor={`delay-${flow.id}`} className={LABEL_CLASS}>Delay (hours)</label>
                            <input
                              id={`delay-${flow.id}`}
                              type="number"
                              min={0}
                              value={activeStep.delayHours ?? 0}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setData((prev) => ({
                                  ...prev,
                                  flows: prev.flows.map((f) =>
                                    f.id === flow.id
                                      ? { ...f, steps: f.steps.map((st, i) => (i === activeStepIdx ? { ...st, delayHours: val } : st)) }
                                      : f
                                  ),
                                }));
                              }}
                              className={`${INPUT_CLASS} font-mono tabular-nums`}
                            />
                          </div>
                          <div className="col-span-2">
                            <label htmlFor={`badge-${flow.id}`} className={LABEL_CLASS}>Badge</label>
                            <input
                              id={`badge-${flow.id}`}
                              type="text"
                              value={activeStep.badge || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setData((prev) => ({
                                  ...prev,
                                  flows: prev.flows.map((f) =>
                                    f.id === flow.id
                                      ? { ...f, steps: f.steps.map((st, i) => (i === activeStepIdx ? { ...st, badge: val } : st)) }
                                      : f
                                  ),
                                }));
                              }}
                              className={INPUT_CLASS}
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor={`subject-${flow.id}`} className={LABEL_CLASS}>Subject</label>
                          <input
                            id={`subject-${flow.id}`}
                            type="text"
                            value={activeStep.subject || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setData((prev) => ({
                                ...prev,
                                flows: prev.flows.map((f) =>
                                  f.id === flow.id
                                    ? { ...f, steps: f.steps.map((st, i) => (i === activeStepIdx ? { ...st, subject: val } : st)) }
                                    : f
                                ),
                              }));
                            }}
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label htmlFor={`headline-${flow.id}`} className={LABEL_CLASS}>Headline</label>
                          <input
                            id={`headline-${flow.id}`}
                            type="text"
                            value={activeStep.headline || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setData((prev) => ({
                                ...prev,
                                flows: prev.flows.map((f) =>
                                  f.id === flow.id
                                    ? { ...f, steps: f.steps.map((st, i) => (i === activeStepIdx ? { ...st, headline: val } : st)) }
                                    : f
                                ),
                              }));
                            }}
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label htmlFor={`body-${flow.id}`} className={LABEL_CLASS}>Body paragraphs</label>
                          <textarea
                            id={`body-${flow.id}`}
                            rows={7}
                            value={(activeStep.bodyParagraphs || []).join("\n\n")}
                            onChange={(e) => {
                              const paras = e.target.value.split(/\n{2,}/);
                              setData((prev) => ({
                                ...prev,
                                flows: prev.flows.map((f) =>
                                  f.id === flow.id
                                    ? { ...f, steps: f.steps.map((st, i) => (i === activeStepIdx ? { ...st, bodyParagraphs: paras } : st)) }
                                    : f
                                ),
                              }));
                            }}
                            className={TEXTAREA_CLASS}
                          />
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label htmlFor={`ctalabel-${flow.id}`} className={LABEL_CLASS}>CTA label</label>
                            <input
                              id={`ctalabel-${flow.id}`}
                              type="text"
                              value={activeStep.ctaLabel || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setData((prev) => ({
                                  ...prev,
                                  flows: prev.flows.map((f) =>
                                    f.id === flow.id
                                      ? { ...f, steps: f.steps.map((st, i) => (i === activeStepIdx ? { ...st, ctaLabel: val } : st)) }
                                      : f
                                  ),
                                }));
                              }}
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div>
                            <label htmlFor={`ctaurl-${flow.id}`} className={LABEL_CLASS}>CTA URL</label>
                            <input
                              id={`ctaurl-${flow.id}`}
                              type="url"
                              value={activeStep.ctaUrl || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setData((prev) => ({
                                  ...prev,
                                  flows: prev.flows.map((f) =>
                                    f.id === flow.id
                                      ? { ...f, steps: f.steps.map((st, i) => (i === activeStepIdx ? { ...st, ctaUrl: val } : st)) }
                                      : f
                                  ),
                                }));
                              }}
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="email"
                            aria-label="Test recipient email"
                            value={testEmailTarget}
                            onChange={(e) => setTestEmailTarget(e.target.value)}
                            placeholder="Test email"
                            className={`${INPUT_CLASS} font-mono w-56`}
                          />
                          <button
                            type="button"
                            onClick={() => handleSendDraftTest(activeStep)}
                            disabled={busyAction === "send_test"}
                            className={BTN_SECONDARY}
                          >
                            <Mail size={16} strokeWidth={1.5} className="text-[#85858B]" /> Send test
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveFlowSteps(flow)}
                            disabled={busyAction === `flow_save_${flow.id}`}
                            className={BTN_PRIMARY}
                          >
                            <Save size={16} strokeWidth={1.5} /> Save flow
                          </button>
                        </div>
                      </div>

                      <InboxPreviewFrame
                        fromName={activeFromName}
                        fromEmail={activeFromEmail}
                        draft={activeStep}
                        brand={brandDraft}
                        title={`Preview ${flow.id} step ${activeStepIdx}`}
                        heightClass="h-[580px]"
                        className="xl:sticky xl:top-20"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ==================================== */}
      {/* 3. CAMPAIGNS (LIST + 3-STEP WIZARD)  */}
      {/* ==================================== */}
      {subTab === "campaigns" && (
        <div className="space-y-6">
          {!showCampaignWizard ? (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-[15px] font-medium text-[#EDEDED]">Campaigns</h4>
                  <p className="text-[12px] text-[#85858B] mt-1">
                    One-time promos and announcements sent safely with Smart Sending (24h)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowCampaignWizard(true);
                    setCampaignStep(1);
                    setConfirmBlastCampaign(false);
                  }}
                  className={BTN_PRIMARY}
                >
                  + New Campaign
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[12px] text-[#85858B]">
                      <th className="py-2 pr-4 font-normal">Name</th>
                      <th className="py-2 pr-4 font-normal">Audience</th>
                      <th className="py-2 pr-4 font-normal">Status</th>
                      <th className="py-2 pr-4 font-normal text-right">Sent</th>
                      <th className="py-2 pr-4 font-normal text-right">Open %</th>
                      <th className="py-2 pr-4 font-normal text-right">Click %</th>
                      <th className="py-2 pr-4 font-normal text-right">Revenue</th>
                      <th className="py-2 font-normal text-right">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {data.campaigns.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-[13px] text-[#85858B]">
                          No campaigns yet — click &ldquo;+ New Campaign&rdquo; to send your first email
                        </td>
                      </tr>
                    ) : (
                      data.campaigns.map((c) => {
                        const cs = data.analytics?.byCampaign?.[c.id];
                        return (
                          <tr key={c.id} className="text-[#EDEDED] hover:bg-white/[0.02]">
                            <td className="py-3 pr-4 font-medium">{c.name}</td>
                            <td className="py-3 pr-4 font-mono text-[12px] text-[#A1A1A6]">{c.target_tag}</td>
                            <td className="py-3 pr-4">
                              <span className="inline-flex items-center gap-2 text-[12px] text-[#A1A1A6] capitalize">
                                <StatusDot color={c.status === "completed" ? "green" : c.status === "paused" ? "muted" : "orange"} />
                                {c.status}
                              </span>
                            </td>
                            <td className="py-3 pr-4 font-mono text-[12px] text-right tabular-nums text-[#A1A1A6]">
                              {c.sent_count}/{c.total_recipients}
                            </td>
                            <td className="py-3 pr-4 font-mono text-[12px] text-right tabular-nums text-[#EDEDED]">
                              {cs ? `${cs.openRate.toFixed(1)}%` : "—"}
                            </td>
                            <td className="py-3 pr-4 font-mono text-[12px] text-right tabular-nums text-[#FE7733]">
                              {cs ? `${cs.clickRate.toFixed(1)}%` : "—"}
                            </td>
                            <td className="py-3 pr-4 font-mono text-[12px] text-right tabular-nums text-[#4CC38A]">
                              {cs && cs.attributedRevenueUsd > 0 ? `$${cs.attributedRevenueUsd.toFixed(2)}` : "—"}
                            </td>
                            <td className="py-3 text-[#85858B] text-[12px] font-mono text-right tabular-nums">
                              {new Date(c.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Quiet 3-step Wizard Bar */}
              <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCampaignWizard(false);
                    setConfirmBlastCampaign(false);
                  }}
                  className="text-[13px] text-[#A1A1A6] hover:text-[#EDEDED] cursor-pointer"
                >
                  ← Back to Campaigns
                </button>
                <div className="flex items-center gap-2 text-[12px] font-mono">
                  {[
                    { step: 1, label: "1. Who" },
                    { step: 2, label: "2. Write" },
                    { step: 3, label: "3. Review & Send" },
                  ].map((item, idx) => (
                    <span key={item.step} className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCampaignStep(item.step)}
                        className={`px-3 py-1 rounded-md border cursor-pointer transition-colors duration-150 ${
                          campaignStep === item.step
                            ? "border-white/[0.16] bg-[#27272A] text-[#EDEDED]"
                            : "border-transparent text-[#85858B] hover:text-[#EDEDED]"
                        }`}
                      >
                        {item.label}
                      </button>
                      {idx < 2 && <span className="text-[#52525B]">→</span>}
                    </span>
                  ))}
                </div>
              </div>

              {/* STEP 1: WHO */}
              {campaignStep === 1 && (
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 max-w-2xl space-y-5">
                  <div>
                    <h4 className="text-[16px] font-medium text-[#EDEDED]">Who should receive this email?</h4>
                    <p className="text-[13px] text-[#85858B] mt-1">Pick a smart segment or tag and choose a safe sending speed</p>
                  </div>

                  <div>
                    <label htmlFor="camp-tag" className={LABEL_CLASS}>Audience</label>
                    <select
                      id="camp-tag"
                      value={campaignDraft.targetTag}
                      onChange={(e) => setCampaignDraft((p) => ({ ...p, targetTag: e.target.value }))}
                      className={INPUT_CLASS}
                    >
                      <option value="all">
                        All subscribed ({data.stats.subscribedContacts.toLocaleString()})
                      </option>
                      {(data.segments || []).length > 0 && (
                        <optgroup label="Smart segments">
                          {data.segments.map((seg) => (
                            <option key={seg.id} value={`${SEGMENT_PREFIX}${seg.id}`}>
                              {seg.label} ({(seg.count || 0).toLocaleString()})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Tags">
                        {data.tags.map((t) => (
                          <option key={t} value={t}>
                            {formatTagOption(t)}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[12px] text-[#A1A1A6]">Sending speed</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setCampaignSendSpeed("warmup")}
                        className={`text-left rounded-lg border p-4 space-y-1 cursor-pointer transition-colors duration-150 ${
                          campaignSendSpeed === "warmup"
                            ? "border-[#FE7733]/60 bg-[#18181B]"
                            : "border-white/[0.08] bg-[#141416] hover:border-white/[0.16]"
                        }`}
                      >
                        <div className="text-[13px] font-medium text-[#EDEDED]">
                          Safe warmup (Recommended)
                        </div>
                        <div className="text-[12px] text-[#85858B]">
                          {campaignDraft.dailyCap}/day in waves of 25 · Protects AWS SES
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCampaignSendSpeed("all")}
                        className={`text-left rounded-lg border p-4 space-y-1 cursor-pointer transition-colors duration-150 ${
                          campaignSendSpeed === "all"
                            ? "border-[#FE7733]/60 bg-[#18181B]"
                            : "border-white/[0.08] bg-[#141416] hover:border-white/[0.16]"
                        }`}
                      >
                        <div className="text-[13px] font-medium text-[#EDEDED]">
                          Send all at once
                        </div>
                        <div className="text-[12px] text-[#85858B]">
                          Queue everyone immediately without daily cap
                        </div>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCampaignAdvanced((v) => !v)}
                    className="text-[12px] text-[#85858B] hover:text-[#EDEDED] underline cursor-pointer"
                  >
                    {showCampaignAdvanced ? "Hide custom limits" : "Customize limits"}
                  </button>

                  {showCampaignAdvanced && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.06]">
                      <div>
                        <label htmlFor="camp-split-days" className={LABEL_CLASS}>Split days</label>
                        <input
                          id="camp-split-days"
                          type="number"
                          min={0}
                          max={365}
                          value={campaignDraft.splitDays}
                          onChange={(e) => {
                            const days = Math.max(0, Math.min(365, Math.round(Number(e.target.value) || 0)));
                            const sample = data.stats.subscribedContacts > 0 ? data.stats.subscribedContacts : 5000;
                            setCampaignDraft((p) => ({
                              ...p,
                              splitDays: days,
                              dailyCap: days >= 1 ? Math.max(1, Math.ceil(sample / days)) : p.dailyCap,
                            }));
                          }}
                          className={`${INPUT_CLASS} font-mono tabular-nums`}
                        />
                      </div>
                      <div>
                        <label htmlFor="camp-cap" className={LABEL_CLASS}>Daily cap</label>
                        <input
                          id="camp-cap"
                          type="number"
                          min={1}
                          max={50000}
                          value={campaignDraft.dailyCap}
                          onChange={(e) =>
                            setCampaignDraft((p) => ({
                              ...p,
                              splitDays: 0,
                              dailyCap: Math.max(1, Number(e.target.value) || 200),
                            }))
                          }
                          className={`${INPUT_CLASS} font-mono tabular-nums`}
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 sm:pt-6 text-[12px] text-[#A1A1A6] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={campaignSmartSend}
                          onChange={(e) => setCampaignSmartSend(e.target.checked)}
                          className="accent-[#FE7733]"
                        />
                        Smart Sending (24h)
                      </label>
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setCampaignStep(2)}
                      className={BTN_PRIMARY}
                    >
                      Continue to Write →
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: WRITE */}
              {campaignStep === 2 && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                  <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
                    {/* Compact Groq AI Writer Strip */}
                    <div className="rounded-lg border border-white/[0.08] bg-[#141416] p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="inline-flex items-center gap-2 text-[#EDEDED] font-medium">
                          <PenLine size={16} strokeWidth={1.5} className="text-[#85858B]" />
                          Write with AI (Groq)
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label="AI goal"
                            value={aiGoal}
                            onChange={(e) => setAiGoal(e.target.value)}
                            className="h-7 rounded-md bg-[#18181B] border border-white/[0.08] px-2 text-[12px] text-[#A1A1A6]"
                          >
                            <option>Past-Buyer Launch Offer</option>
                            <option>48-Hour Flash Discount</option>
                            <option>New Tool Announcement</option>
                            <option>Customer Reactivation</option>
                          </select>
                          <select
                            aria-label="Output language"
                            value={aiLanguage}
                            onChange={(e) => setAiLanguage(e.target.value)}
                            className="h-7 rounded-md bg-[#18181B] border border-white/[0.08] px-2 text-[12px] text-[#A1A1A6]"
                          >
                            <option>English</option>
                            <option>French</option>
                            <option>Arabic</option>
                            <option>Moroccan Darija</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                        <textarea
                          id="ai-prompt"
                          rows={2}
                          value={aiPrompt}
                          onChange={(e) => setAiPrompt(e.target.value)}
                          placeholder="Describe your offer (Darija, English, French, or Arabic)"
                          className={`${TEXTAREA_CLASS} flex-1 py-2`}
                        />
                        <button
                          type="button"
                          onClick={handleGenerateCampaignWithGroq}
                          disabled={busyAction === "ai_campaign"}
                          className={`${BTN_OFFWHITE} flex-shrink-0`}
                        >
                          {busyAction === "ai_campaign" ? "Writing..." : "Generate"}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="camp-subject" className={LABEL_CLASS}>Subject</label>
                      <input
                        id="camp-subject"
                        type="text"
                        value={campaignDraft.subject}
                        onChange={(e) => setCampaignDraft((p) => ({ ...p, subject: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="camp-headline" className={LABEL_CLASS}>Headline</label>
                      <input
                        id="camp-headline"
                        type="text"
                        value={campaignDraft.headline}
                        onChange={(e) => setCampaignDraft((p) => ({ ...p, headline: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="camp-body" className={LABEL_CLASS}>Message body</label>
                      <textarea
                        id="camp-body"
                        rows={8}
                        value={campaignDraft.bodyText}
                        onChange={(e) => setCampaignDraft((p) => ({ ...p, bodyText: e.target.value }))}
                        className={TEXTAREA_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="camp-cta-label" className={LABEL_CLASS}>Button label</label>
                        <input
                          id="camp-cta-label"
                          type="text"
                          value={campaignDraft.ctaLabel}
                          onChange={(e) => setCampaignDraft((p) => ({ ...p, ctaLabel: e.target.value }))}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label htmlFor="camp-cta-url" className={LABEL_CLASS}>Button link</label>
                        <input
                          id="camp-cta-url"
                          type="url"
                          value={campaignDraft.ctaUrl}
                          onChange={(e) => setCampaignDraft((p) => ({ ...p, ctaUrl: e.target.value }))}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowCampaignMore((v) => !v)}
                      className="text-[12px] text-[#85858B] hover:text-[#EDEDED] underline cursor-pointer"
                    >
                      {showCampaignMore ? "Hide more options" : "More options (name, badge, preview text)"}
                    </button>

                    {showCampaignMore && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
                        <div>
                          <label htmlFor="camp-name" className={LABEL_CLASS}>Campaign name</label>
                          <input
                            id="camp-name"
                            type="text"
                            value={campaignDraft.name}
                            onChange={(e) => setCampaignDraft((p) => ({ ...p, name: e.target.value }))}
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label htmlFor="camp-badge" className={LABEL_CLASS}>Badge</label>
                          <input
                            id="camp-badge"
                            type="text"
                            value={campaignDraft.badge}
                            onChange={(e) => setCampaignDraft((p) => ({ ...p, badge: e.target.value }))}
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="camp-preview" className={LABEL_CLASS}>Inbox preview text</label>
                          <input
                            id="camp-preview"
                            type="text"
                            value={campaignDraft.previewText}
                            onChange={(e) => setCampaignDraft((p) => ({ ...p, previewText: e.target.value }))}
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setCampaignStep(1)}
                        className={BTN_SECONDARY}
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setCampaignStep(3)}
                        className={BTN_PRIMARY}
                      >
                        Continue to Review →
                      </button>
                    </div>
                  </div>

                  <InboxPreviewFrame
                    fromName={activeFromName}
                    fromEmail={activeFromEmail}
                    draft={campaignPreviewDraft}
                    brand={brandDraft}
                    title="Campaign Email Preview"
                    heightClass="h-[640px]"
                    className="xl:sticky xl:top-20"
                  />
                </div>
              )}

              {/* STEP 3: REVIEW & SEND */}
              {campaignStep === 3 && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                  <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-6 space-y-5">
                    <div>
                      <h4 className="text-[16px] font-medium text-[#EDEDED]">Ready to launch?</h4>
                      <p className="text-[13px] text-[#85858B] mt-1">
                        Always send a quick test to your inbox before launching to subscribers
                      </p>
                    </div>

                    <div className="rounded-lg border border-white/[0.08] bg-[#18181B] divide-y divide-white/[0.06] text-[13px]">
                      <div className="px-4 py-3 flex justify-between gap-3">
                        <span className="text-[#85858B]">Audience</span>
                        <span className="font-mono text-[#EDEDED]">
                          {campaignSendSpeed === "all"
                            ? `All subscribed (${data.stats.subscribedContacts.toLocaleString()})`
                            : campaignDraft.targetTag}
                        </span>
                      </div>
                      <div className="px-4 py-3 flex justify-between gap-3">
                        <span className="text-[#85858B]">Speed</span>
                        <span className="font-mono text-[#EDEDED] tabular-nums">
                          {campaignSendSpeed === "all"
                            ? "All at once (immediate)"
                            : `Safe warmup (${campaignDraft.dailyCap}/day · waves of 25)`}
                        </span>
                      </div>
                      <div className="px-4 py-3 flex justify-between gap-3">
                        <span className="text-[#85858B]">Smart Sending</span>
                        <span className="font-mono text-[#4CC38A]">
                          {campaignSmartSend ? "ON (skip emailed in 24h)" : "OFF"}
                        </span>
                      </div>
                      <div className="px-4 py-3 flex justify-between gap-3">
                        <span className="text-[#85858B]">Subject</span>
                        <span className="text-[#EDEDED] text-right truncate max-w-[260px]">
                          {campaignDraft.subject}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="camp-test-email" className={LABEL_CLASS}>Send test to</label>
                      <div className="flex flex-wrap gap-2">
                        <input
                          id="camp-test-email"
                          type="email"
                          value={testEmailTarget}
                          onChange={(e) => setTestEmailTarget(e.target.value)}
                          placeholder="you@domain.com"
                          className={`${INPUT_CLASS} font-mono flex-1`}
                        />
                        <button
                          type="button"
                          onClick={() => handleSendDraftTest(campaignDraft)}
                          disabled={busyAction === "send_test"}
                          className={BTN_SECONDARY}
                        >
                          <Mail size={16} strokeWidth={1.5} className="text-[#85858B]" /> Send test
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => setCampaignStep(2)}
                        className={BTN_SECONDARY}
                      >
                        ← Back
                      </button>

                      {campaignSendSpeed === "all" && confirmBlastCampaign ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCreateAndQueueCampaign({ blastAll: true })}
                            disabled={busyAction === "blast_campaign"}
                            className="h-9 px-4 rounded-lg bg-[#E5484D] hover:bg-[#ee5b60] text-white text-[13px] font-medium cursor-pointer"
                          >
                            {busyAction === "blast_campaign"
                              ? "Queueing..."
                              : `Confirm send all ${data.stats.subscribedContacts.toLocaleString()}`}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmBlastCampaign(false)}
                            className={BTN_SECONDARY}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (campaignSendSpeed === "all") setConfirmBlastCampaign(true);
                            else handleCreateAndQueueCampaign({ blastAll: false });
                          }}
                          disabled={busyAction === "create_campaign" || busyAction === "blast_campaign"}
                          className={BTN_PRIMARY}
                        >
                          <Send size={16} strokeWidth={1.5} />
                          {busyAction === "create_campaign" ? "Launching..." : "Launch campaign"}
                        </button>
                      )}
                    </div>
                  </div>

                  <InboxPreviewFrame
                    fromName={activeFromName}
                    fromEmail={activeFromEmail}
                    draft={campaignPreviewDraft}
                    brand={brandDraft}
                    title="Final Campaign Preview"
                    heightClass="h-[640px]"
                    className="xl:sticky xl:top-20"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================================== */}
      {/* 4. AUDIENCE (DIRECTORY + CSV MODAL)  */}
      {/* ==================================== */}
      {subTab === "contacts" && (
        <div className="space-y-6">
          {showImportCsv && (
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <h4 className="text-[15px] font-medium text-[#EDEDED]">Import CSV subscribers</h4>
                <p className="text-[13px] text-[#A1A1A6]">
                  Accepts headers (<span className="font-mono text-[#EDEDED]">email,first_name,full_name</span>) or one email per line. Deduplicates automatically and keeps unsubscribes.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <label className={BTN_SECONDARY}>
                  <Upload size={16} strokeWidth={1.5} className="text-[#85858B]" /> Choose CSV
                  <input type="file" accept=".csv,.txt" onChange={handleCsvFileUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setShowImportCsv(false)}
                  className={BTN_SECONDARY}
                >
                  Close
                </button>
              </div>
            </div>

            {uploadedCsv && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#18181B] px-4 py-3 text-[12px]">
                <div className="flex flex-wrap items-center gap-2 text-[#EDEDED]">
                  <StatusDot color="green" />
                  <span className="font-mono font-medium">{uploadedCsv.fileName}</span>
                  <span className="text-[#85858B] font-mono tabular-nums">({formatFileSize(uploadedCsv.fileSizeBytes)})</span>
                  <span className="text-[#4CC38A] font-mono tabular-nums">
                    {uploadedCsv.contacts.length.toLocaleString()} unique
                  </span>
                  {(uploadedCsv.duplicateCount > 0 || uploadedCsv.invalidCount > 0) && (
                    <span className="text-[#85858B] font-mono tabular-nums">
                      · {uploadedCsv.duplicateCount.toLocaleString()} dup, {uploadedCsv.invalidCount.toLocaleString()} invalid
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setUploadedCsv(null)}
                  className="text-[12px] text-[#A1A1A6] hover:text-[#EDEDED] underline cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  Clear
                </button>
              </div>
            )}

            <div>
              <label htmlFor="csv-paste" className="sr-only">CSV contact rows</label>
              <textarea
                id="csv-paste"
                rows={5}
                value={csvText}
                onChange={(e) => {
                  if (uploadedCsv) setUploadedCsv(null);
                  setCsvText(e.target.value);
                }}
                placeholder={"email,first_name\njohn@example.com,John\nsarah@woodshop.com,Sarah"}
                className={`${TEXTAREA_CLASS} font-mono text-[12px]`}
              />
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#0D0D0F] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#18181B] p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setImportMode("single")}
                    className={`h-8 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      importMode === "single"
                        ? "bg-[#27272A] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "text-[#85858B] hover:text-[#EDEDED]"
                    }`}
                  >
                    Single group
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode("split")}
                    className={`h-8 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      importMode === "split"
                        ? "bg-[#27272A] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "text-[#85858B] hover:text-[#EDEDED]"
                    }`}
                  >
                    Split into groups
                  </button>
                </div>
                {activeImport.contacts.length > 0 && (
                  <div className="text-[12px] font-mono text-[#4CC38A] tabular-nums">
                    {plannedImport.flatContacts.length.toLocaleString()} contacts → {plannedImport.groups.length}{" "}
                    {plannedImport.groups.length === 1 ? "group" : "groups"}
                  </div>
                )}
              </div>

              {importMode === "single" ? (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="import-tag" className={LABEL_CLASS}>Group name</label>
                    <input
                      id="import-tag"
                      type="text"
                      value={importTag}
                      onChange={(e) => setImportTag(e.target.value)}
                      placeholder="group_1_day1_warmup"
                      className={`${INPUT_CLASS} font-mono`}
                    />
                  </div>
                  <div>
                    <label htmlFor="import-range-start" className={LABEL_CLASS}>From #</label>
                    <input
                      id="import-range-start"
                      type="number"
                      min={1}
                      value={importRangeStart}
                      onChange={(e) => setImportRangeStart(Math.max(1, Number(e.target.value) || 1))}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="import-range-end" className={LABEL_CLASS}>To # (blank = all)</label>
                    <input
                      id="import-range-end"
                      type="number"
                      min={0}
                      value={importRangeEnd}
                      onChange={(e) => setImportRangeEnd(e.target.value)}
                      placeholder="All"
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="import-group-prefix" className={LABEL_CLASS}>Group prefix</label>
                      <input
                        id="import-group-prefix"
                        type="text"
                        value={importGroupPrefix}
                        onChange={(e) => setImportGroupPrefix(e.target.value)}
                        placeholder="group"
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="import-group-size" className={LABEL_CLASS}>Emails per group</label>
                      <input
                        id="import-group-size"
                        type="number"
                        min={1}
                        max={50000}
                        value={importGroupSize}
                        onChange={(e) => setImportGroupSize(Math.max(1, Math.min(50000, Number(e.target.value) || 200)))}
                        className={`${INPUT_CLASS} font-mono tabular-nums`}
                      />
                    </div>
                    <div>
                      <label htmlFor="import-master-tag" className={LABEL_CLASS}>Master tag (optional)</label>
                      <input
                        id="import-master-tag"
                        type="text"
                        value={importMasterTag}
                        onChange={(e) => setImportMasterTag(e.target.value)}
                        placeholder="past_buyer"
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                  </div>

                  {plannedImport.groups.length > 0 && (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-white/[0.08] bg-[#111113] divide-y divide-white/[0.06]">
                      {plannedImport.groups.map((grp) => (
                        <div key={grp.index} className="px-3 py-2 flex flex-wrap items-center gap-3">
                          <span className="w-40 text-[12px] font-mono text-[#A1A1A6] tabular-nums flex-shrink-0">
                            Group {grp.index + 1} · #{grp.start}–{grp.end} ({grp.count})
                          </span>
                          <input
                            type="text"
                            aria-label={`Custom name for group ${grp.index + 1}`}
                            value={
                              importCustomGroupNames[grp.index] !== undefined
                                ? importCustomGroupNames[grp.index]
                                : grp.name
                            }
                            onChange={(e) =>
                              setImportCustomGroupNames((prev) => ({
                                ...prev,
                                [grp.index]: e.target.value,
                              }))
                            }
                            placeholder={grp.name}
                            className="flex-1 min-w-[180px] h-8 rounded-md bg-[#18181B] border border-white/[0.08] focus:border-[#FE7733]/60 focus:outline-none px-2.5 text-[12px] font-mono text-[#EDEDED]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-[12px] font-mono text-[#85858B] tabular-nums">
                {activeImport.contacts.length > 0 && !uploadedCsv && (
                  <>
                    {activeImport.contacts.length.toLocaleString()} unique emails ready
                    {(activeImport.duplicateCount > 0 || activeImport.invalidCount > 0)
                      ? ` · ${activeImport.duplicateCount.toLocaleString()} dup, ${activeImport.invalidCount.toLocaleString()} invalid`
                      : ""}
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={handleImportContacts}
                disabled={busyAction === "import" || plannedImport.flatContacts.length === 0}
                className={BTN_PRIMARY}
              >
                <Upload size={16} strokeWidth={1.5} />
                {busyAction === "import"
                  ? importProgress || "Importing..."
                  : plannedImport.groups.length > 1
                  ? `Import ${plannedImport.groups.length} groups (${plannedImport.flatContacts.length.toLocaleString()})`
                  : "Import contacts"}
              </button>
            </div>
          </div>
          )}

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-[15px] font-medium text-[#EDEDED]">
                Audience{" "}
                <span className="font-mono text-[12px] text-[#85858B] font-normal ml-1 tabular-nums">
                  {(data.contactsPagination?.totalCount || 0) > 0
                    ? `${(data.contactsPagination.showingFrom || 0).toLocaleString()}–${(data.contactsPagination.showingTo || 0).toLocaleString()} of ${(data.contactsPagination.totalCount || 0).toLocaleString()}`
                    : "0"}
                </span>
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportCsv((v) => !v)}
                  className={showImportCsv ? BTN_SECONDARY : BTN_PRIMARY}
                >
                  <Upload size={16} strokeWidth={1.5} />
                  {showImportCsv ? "Hide importer" : "+ Import CSV"}
                </button>
                <div className="relative w-52">
                  <label htmlFor="contact-search" className="sr-only">Search email</label>
                  <Search size={16} strokeWidth={1.5} className="absolute left-3 top-2.5 text-[#85858B] pointer-events-none" />
                  <input
                    id="contact-search"
                    type="text"
                    value={contactSearch}
                    onChange={(e) => {
                      const nextQ = e.target.value;
                      contactsQueryRef.current = { ...contactsQueryRef.current, q: nextQ, page: 1 };
                      setContactSearch(nextQ);
                      setContactPage(1);
                      setContactPageInput("1");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        loadContactsPage({
                          q: contactSearch,
                          tag: contactTagFilter,
                          page: 1,
                          pageSize: contactPageSize,
                        });
                      }
                    }}
                    placeholder="Search email"
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
                <div className="w-44">
                  <label htmlFor="contact-tag-filter" className="sr-only">Filter by tag</label>
                  <select
                    id="contact-tag-filter"
                    value={contactTagFilter}
                    onChange={(e) => handleTagFilterSelect(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="all">
                      All tags ({data.stats.subscribedContacts.toLocaleString()})
                    </option>
                    {data.tags.map((t) => (
                      <option key={t} value={t}>
                        {formatTagOption(t)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-36">
                  <label htmlFor="contact-page-size" className="sr-only">Contacts per page</label>
                  <select
                    id="contact-page-size"
                    value={contactPageSize}
                    onChange={(e) => handlePageSizeSelect(e.target.value)}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  >
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                    <option value={200}>200 / page</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    loadContactsPage({
                      q: contactSearch,
                      tag: contactTagFilter,
                      page: 1,
                      pageSize: contactPageSize,
                    })
                  }
                  disabled={contactsLoading}
                  className={BTN_SECONDARY}
                >
                  {contactsLoading ? "Loading…" : "Filter"}
                </button>
              </div>
            </div>

            {(data.segments || []).length > 0 && (
              <div className="space-y-2">
                <div className="text-[12px] text-[#85858B]">Smart segments</div>
                <div className="flex flex-wrap items-center gap-2">
                  {data.segments.map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      title={seg.description}
                      onClick={() => handleSegmentFilterSelect(seg.id)}
                      className={`h-8 px-3 rounded-md border text-[12px] tabular-nums cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        contactSegmentFilter === seg.id
                          ? "border-white/[0.16] bg-[#27272A] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                          : "border-white/[0.08] bg-[#18181B] text-[#A1A1A6] hover:text-[#EDEDED]"
                      }`}
                    >
                      {seg.label}{" "}
                      <span className="font-mono text-[#85858B]">({(seg.count || 0).toLocaleString()})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(data.tagCounts || []).length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTagFilterSelect("all")}
                  className={`h-8 px-3 rounded-md border text-[12px] font-mono tabular-nums cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    !contactSegmentFilter && contactTagFilter === "all"
                      ? "border-white/[0.16] bg-[#27272A] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "border-white/[0.08] bg-[#18181B] text-[#A1A1A6] hover:text-[#EDEDED]"
                  }`}
                >
                  all ({data.stats.subscribedContacts.toLocaleString()})
                </button>
                {data.tagCounts.map((tc) => (
                  <button
                    key={tc.tag}
                    type="button"
                    onClick={() => handleTagFilterSelect(tc.tag)}
                    className={`h-8 px-3 rounded-md border text-[12px] font-mono tabular-nums cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      !contactSegmentFilter && contactTagFilter === tc.tag
                        ? "border-white/[0.16] bg-[#27272A] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "border-white/[0.08] bg-[#18181B] text-[#A1A1A6] hover:text-[#EDEDED]"
                    }`}
                  >
                    {tc.tag} ({tc.subscribed.toLocaleString()})
                  </button>
                ))}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[12px] text-[#85858B]">
                    <th className="py-2 pr-4 font-normal">Email</th>
                    <th className="py-2 pr-4 font-normal">Name</th>
                    <th className="py-2 pr-4 font-normal">Tags</th>
                    <th className="py-2 pr-4 font-normal">Status</th>
                    <th className="py-2 font-normal text-right">Actions</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-white/[0.06] transition-opacity duration-150 ${
                    contactsLoading ? "opacity-60" : "opacity-100"
                  }`}
                >
                  {data.contacts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[13px] text-[#85858B]">
                        No contacts yet — import a CSV above to populate your audience
                      </td>
                    </tr>
                  ) : (
                    data.contacts.map((c) => (
                      <tr key={c.id} className="text-[#EDEDED] hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 font-mono text-[12px]">
                          <button
                            type="button"
                            onClick={() => setSelectedContactId(c.id)}
                            className="text-[#EDEDED] hover:text-[#FE7733] hover:underline text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 rounded-sm"
                          >
                            {c.email}
                          </button>
                        </td>
                        <td className="py-3 pr-4 text-[#A1A1A6]">{c.full_name || c.first_name || "—"}</td>
                        <td className="py-3 pr-4">
                          <span className="font-mono text-[12px] text-[#85858B]">
                            {(c.tags || []).join(", ") || "—"}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center gap-2 text-[12px] text-[#A1A1A6] capitalize">
                            <StatusDot color={c.status === "subscribed" ? "green" : "red"} />
                            {c.status}
                          </span>
                        </td>
                        <td className="py-3 text-right space-x-3">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateContactStatus(
                                c.id,
                                c.status === "subscribed" ? "unsubscribed" : "subscribed"
                              )
                            }
                            className="text-[12px] text-[#A1A1A6] hover:text-[#EDEDED] underline rounded-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50"
                          >
                            {c.status === "subscribed" ? "Unsubscribe" : "Resubscribe"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteContact(c.id)}
                            className="text-[#85858B] hover:text-[#E5484D] rounded-sm cursor-pointer align-middle focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50"
                            aria-label={`Delete ${c.email}`}
                          >
                            <Trash2 size={16} strokeWidth={1.5} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {(data.contactsPagination?.totalCount || 0) > 0 && (
              <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="text-[12px] font-mono text-[#85858B] tabular-nums">
                  Showing {(data.contactsPagination.showingFrom || 0).toLocaleString()}–
                  {(data.contactsPagination.showingTo || 0).toLocaleString()} of{" "}
                  {(data.contactsPagination.totalCount || 0).toLocaleString()}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGoToContactPage(1)}
                    disabled={contactsLoading || contactPage <= 1}
                    className={`${BTN_SECONDARY} h-8 px-3 text-[12px]`}
                  >
                    First
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGoToContactPage(contactPage - 1)}
                    disabled={contactsLoading || contactPage <= 1}
                    className={`${BTN_SECONDARY} h-8 px-3 text-[12px]`}
                  >
                    Prev
                  </button>
                  <div className="flex items-center gap-2 text-[12px] font-mono text-[#A1A1A6] tabular-nums">
                    <label htmlFor="contact-page-jump" className="text-[#85858B]">Page</label>
                    <input
                      id="contact-page-jump"
                      type="number"
                      min={1}
                      max={Math.max(1, data.contactsPagination.totalPages || 1)}
                      value={contactPageInput}
                      onChange={(e) => setContactPageInput(e.target.value)}
                      onBlur={() => handleGoToContactPage(contactPageInput)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleGoToContactPage(contactPageInput);
                        }
                      }}
                      disabled={contactsLoading}
                      className="w-16 h-8 rounded-md bg-[#18181B] border border-white/[0.08] hover:border-white/[0.16] focus:border-[#FE7733]/60 focus:outline-none px-2 text-center text-[12px] font-mono text-[#EDEDED] tabular-nums"
                    />
                    <span className="text-[#85858B]">
                      / {(data.contactsPagination.totalPages || 1).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleGoToContactPage(contactPage + 1)}
                    disabled={
                      contactsLoading || contactPage >= (data.contactsPagination.totalPages || 1)
                    }
                    className={`${BTN_SECONDARY} h-8 px-3 text-[12px]`}
                  >
                    Next
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleGoToContactPage(data.contactsPagination.totalPages || 1)
                    }
                    disabled={
                      contactsLoading || contactPage >= (data.contactsPagination.totalPages || 1)
                    }
                    className={`${BTN_SECONDARY} h-8 px-3 text-[12px]`}
                  >
                    Last
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================== */}
      {/* 5. SETTINGS (PROVIDERS + BRAND)      */}
      {/* ==================================== */}
      {subTab === "settings" && (
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#111113] p-1 gap-1">
            <button
              type="button"
              onClick={() => setSettingsSubTab("providers")}
              className={`h-8 px-4 rounded-[6px] text-[13px] font-medium cursor-pointer transition-colors duration-150 ${
                settingsSubTab === "providers"
                  ? "bg-[#27272A] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                  : "text-[#85858B] hover:text-[#EDEDED]"
              }`}
            >
              Sending Providers ({data.providers.length || 6})
            </button>
            <button
              type="button"
              onClick={() => setSettingsSubTab("brand")}
              className={`h-8 px-4 rounded-[6px] text-[13px] font-medium cursor-pointer transition-colors duration-150 ${
                settingsSubTab === "brand"
                  ? "bg-[#27272A] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                  : "text-[#85858B] hover:text-[#EDEDED]"
              }`}
            >
              Logo &amp; Email Footer
            </button>
          </div>

          {settingsSubTab === "providers" && (
            <div className="space-y-4">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-center gap-3 text-[13px] text-[#A1A1A6] h-9">
              <Lock size={16} strokeWidth={1.5} className="text-[#85858B] flex-shrink-0" />
              <span>
                API keys are encrypted at rest with <span className="text-[#EDEDED] font-medium">AES-256-GCM</span>. Failover follows priority order on 429, 5xx, or daily limit.
              </span>
            </div>
            <div className="w-full sm:w-64 flex-shrink-0">
              <label htmlFor="prov-test-email" className={LABEL_CLASS}>Test recipient</label>
              <input
                id="prov-test-email"
                type="email"
                value={testEmailTarget}
                onChange={(e) => setTestEmailTarget(e.target.value)}
                placeholder="you@domain.com"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>

          {data.providers.length === 0 && !loading && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-8 text-center text-[13px] text-[#85858B]">
              Sign in as Admin to configure AWS SES, Resend, Brevo, SendGrid, Postmark, and Mailgun
            </div>
          )}

          {data.providers.map((p) => {
            const expanded = expandedProviderId === p.id;
            const draft = providerDrafts[p.id] || {
              enabled: p.enabled,
              isActive: p.isActive,
              priority: p.priority,
              dailyLimit: p.dailyLimit,
              fromEmail: p.fromEmail,
              fromName: p.fromName,
              replyTo: p.replyTo || "",
              publicConfig: p.publicConfig || {},
              secrets: {},
            };
            const currentTransport =
              draft.publicConfig?.transport || p.activeTransport || "api";
            const isSmtpTransport = currentTransport === "smtp";
            const allPublicFields = p.publicFields || [];
            const allSecretFields = p.secretFields || [];
            const publicFields = allPublicFields.filter((f) =>
              isSmtpTransport
                ? f.key === "smtpHost" || f.key === "smtpPort" || f.key === "region" || f.key === "domain"
                : f.key !== "smtpHost" && f.key !== "smtpPort"
            );
            const secretFields = allSecretFields.filter((f) =>
              isSmtpTransport
                ? f.key === "smtpUsername" || f.key === "smtpPassword"
                : f.key !== "smtpUsername" && f.key !== "smtpPassword"
            );
            const csvNotice = providerCsvNotice[p.id];

            return (
              <div
                key={p.id}
                className={`rounded-xl border bg-[#111113] overflow-hidden ${
                  p.isActive ? "border-[#FE7733]/35" : "border-white/[0.08]"
                }`}
              >
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusDot
                        color={p.isConfigured ? "green" : p.isActive ? "orange" : "muted"}
                      />
                      <h4 className="text-[15px] font-medium text-[#EDEDED]">{p.displayName}</h4>
                      <span className="text-[12px] font-mono text-[#85858B] tabular-nums">
                        {p.isActive ? "Primary" : p.enabled ? "Failover" : "Off"} ·{" "}
                        {p.isConfigured
                          ? `${(p.activeTransport || "api").toUpperCase()} · ${
                              p.envFallbackReady ? "Env keys ready" : "Vault keys"
                            }`
                          : "Not configured"}{" "}
                        · P{p.priority} · {p.sentToday.toLocaleString()}/{p.dailyLimit.toLocaleString()} today
                      </span>
                    </div>
                    <p className="text-[13px] text-[#A1A1A6] pl-4">{p.description}</p>
                    <div className="pl-4 max-w-xs">
                      <QuotaBar sent={p.sentToday} limit={p.dailyLimit} />
                    </div>
                    {p.lastError && (
                      <p className="text-[12px] text-[#E5484D] pl-4 font-mono">Last error: {p.lastError}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedProviderId(expanded ? "" : p.id)}
                    aria-label={expanded ? `Collapse ${p.displayName} settings` : `Configure ${p.displayName}`}
                    aria-expanded={expanded}
                    className={`${BTN_SECONDARY} flex-shrink-0`}
                  >
                    Configure
                    {expanded ? (
                      <ChevronUp size={16} strokeWidth={1.5} className="text-[#85858B]" />
                    ) : (
                      <ChevronDown size={16} strokeWidth={1.5} className="text-[#85858B]" />
                    )}
                  </button>
                </div>

                {expanded && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveProvider(p.id);
                    }}
                    className="border-t border-white/[0.08] p-5 bg-[#0D0D0F] space-y-6"
                  >
                    {/* Section 1: Transport & credentials */}
                    <div className="space-y-4">
                      <div className="text-[12px] font-medium text-[#A1A1A6]">Transport &amp; credentials</div>

                      <div className="rounded-lg border border-white/[0.08] bg-[#141416] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="text-[13px] font-medium text-[#EDEDED]">
                            Import credentials CSV
                          </div>
                          <p className="text-[12px] text-[#85858B]">
                            AWS SES <span className="font-mono text-[#A1A1A6]">credentials.csv</span>, IAM CSV, or provider SMTP/API CSV — parsed locally, encrypted on save
                          </p>
                        </div>
                        <label className={`${BTN_SECONDARY} flex-shrink-0 focus-within:ring-2 focus-within:ring-[#FE7733]/50`}>
                          <Upload size={16} strokeWidth={1.5} className="text-[#85858B]" />
                          <span>Upload CSV</span>
                          <input
                            type="file"
                            accept=".csv,.txt"
                            onChange={(e) => handleProviderCsvUpload(p, e)}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {csvNotice && (
                        <div
                          className={`text-[12px] font-mono rounded-lg px-3 py-2 border ${
                            csvNotice.ok
                              ? "bg-[#4CC38A]/10 border-[#4CC38A]/25 text-[#4CC38A]"
                              : "bg-[#E5484D]/10 border-[#E5484D]/25 text-[#E5484D]"
                          }`}
                        >
                          {csvNotice.text}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-6">
                          <ToggleSwitch
                            id={`enabled-${p.id}`}
                            checked={draft.enabled}
                            onChange={(val) =>
                              setProviderDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, enabled: val },
                              }))
                            }
                            label="Enabled for sending and failover"
                            accent="offwhite"
                          />
                          <ToggleSwitch
                            id={`primary-${p.id}`}
                            checked={draft.isActive}
                            onChange={(val) =>
                              setProviderDrafts((prev) => ({
                                ...prev,
                                [p.id]: {
                                  ...draft,
                                  isActive: val,
                                  enabled: val ? true : draft.enabled,
                                },
                              }))
                            }
                            label="Primary active sender"
                            accent="orange"
                          />
                        </div>

                        <div
                          role="group"
                          aria-label={`${p.displayName} transport`}
                          className="inline-flex rounded-[10px] border border-white/[0.08] bg-[#18181B] p-1 gap-1"
                        >
                          {[
                            { id: "api", label: "API (REST / IAM)" },
                            { id: "smtp", label: "SMTP (STARTTLS 587)" },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setProviderDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    ...draft,
                                    publicConfig: {
                                      ...(draft.publicConfig || {}),
                                      transport: opt.id,
                                      smtpHost:
                                        draft.publicConfig?.smtpHost ||
                                        resolveDefaultSmtpHost(p.id, draft.publicConfig?.region),
                                      smtpPort: draft.publicConfig?.smtpPort || 587,
                                    },
                                  },
                                }))
                              }
                              className={`h-8 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 ${EASE_CLASS} ${
                                currentTransport === opt.id
                                  ? "bg-[#232326] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                                  : "text-[#85858B] hover:text-[#EDEDED]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {publicFields.length > 0 && (
                        <div className={`grid grid-cols-1 ${publicFields.length > 1 ? "md:grid-cols-2" : ""} gap-3`}>
                          {publicFields.map((field) => (
                            <div key={field.key}>
                              <label htmlFor={`pub-${p.id}-${field.key}`} className={LABEL_CLASS}>
                                {field.label}
                              </label>
                              <input
                                id={`pub-${p.id}-${field.key}`}
                                name={`pub-${p.id}-${field.key}`}
                                type="text"
                                placeholder={field.placeholder}
                                value={draft.publicConfig?.[field.key] || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const nextPublic = {
                                    ...(draft.publicConfig || {}),
                                    [field.key]: val,
                                  };
                                  if (
                                    p.id === "aws_ses" &&
                                    field.key === "region" &&
                                    (!nextPublic.smtpHost ||
                                      /^email-smtp\.[a-z0-9-]+\.amazonaws\.com$/i.test(nextPublic.smtpHost))
                                  ) {
                                    nextPublic.smtpHost = resolveDefaultSmtpHost("aws_ses", val);
                                  }
                                  setProviderDrafts((prev) => ({
                                    ...prev,
                                    [p.id]: {
                                      ...draft,
                                      publicConfig: nextPublic,
                                    },
                                  }));
                                }}
                                className={`${INPUT_CLASS} font-mono`}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {secretFields.length > 0 && (
                        <div className={`grid grid-cols-1 ${secretFields.length > 1 ? "md:grid-cols-2" : ""} gap-3`}>
                          {secretFields.map((field) => (
                            <div key={field.key}>
                              <label htmlFor={`sec-${p.id}-${field.key}`} className={LABEL_CLASS}>
                                {field.label}
                                {p.secretMasks?.[field.key] && (
                                  <span className="text-[#4CC38A] font-mono ml-2">
                                    saved {p.secretMasks[field.key]}
                                  </span>
                                )}
                              </label>
                              <input
                                id={`sec-${p.id}-${field.key}`}
                                name={`sec-${p.id}-${field.key}`}
                                type={field.key === "smtpUsername" ? "text" : "password"}
                                autoComplete={field.key === "smtpUsername" ? "off" : "new-password"}
                                placeholder={p.secretMasks?.[field.key] ? "Leave blank to keep saved value" : field.placeholder}
                                value={draft.secrets?.[field.key] || ""}
                                onChange={(e) =>
                                  setProviderDrafts((prev) => ({
                                    ...prev,
                                    [p.id]: {
                                      ...draft,
                                      secrets: { ...(draft.secrets || {}), [field.key]: e.target.value },
                                    },
                                  }))
                                }
                                className={`${INPUT_CLASS} font-mono`}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      <p className="text-[12px] text-[#85858B]">{String(p.docsHint || "").replace(/\.$/, "")}</p>
                    </div>

                    {/* Section 2: Sender & quotas */}
                    <div className="pt-5 border-t border-white/[0.08] space-y-4">
                      <div className="text-[12px] font-medium text-[#A1A1A6]">Sender &amp; quotas</div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label htmlFor={`fromName-${p.id}`} className={LABEL_CLASS}>From name</label>
                          <input
                            id={`fromName-${p.id}`}
                            name={`fromName-${p.id}`}
                            type="text"
                            value={draft.fromName}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({ ...prev, [p.id]: { ...draft, fromName: e.target.value } }))
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label htmlFor={`fromEmail-${p.id}`} className={LABEL_CLASS}>From email</label>
                          <input
                            id={`fromEmail-${p.id}`}
                            name={`fromEmail-${p.id}`}
                            type="email"
                            value={draft.fromEmail}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({ ...prev, [p.id]: { ...draft, fromEmail: e.target.value } }))
                            }
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>
                        <div>
                          <label htmlFor={`replyTo-${p.id}`} className={LABEL_CLASS}>Reply-to (optional)</label>
                          <input
                            id={`replyTo-${p.id}`}
                            name={`replyTo-${p.id}`}
                            type="email"
                            value={draft.replyTo}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({ ...prev, [p.id]: { ...draft, replyTo: e.target.value } }))
                            }
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor={`dailyLimit-${p.id}`} className={LABEL_CLASS}>Daily limit (max 50,000)</label>
                          <input
                            id={`dailyLimit-${p.id}`}
                            name={`dailyLimit-${p.id}`}
                            type="number"
                            min={1}
                            max={50000}
                            value={draft.dailyLimit}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, dailyLimit: Number(e.target.value) || 1000 },
                              }))
                            }
                            className={`${INPUT_CLASS} font-mono tabular-nums`}
                          />
                        </div>
                        <div>
                          <label htmlFor={`priority-${p.id}`} className={LABEL_CLASS}>Failover priority (1 = highest)</label>
                          <input
                            id={`priority-${p.id}`}
                            name={`priority-${p.id}`}
                            type="number"
                            min={1}
                            max={99}
                            value={draft.priority}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, priority: Number(e.target.value) || 10 },
                              }))
                            }
                            className={`${INPUT_CLASS} font-mono tabular-nums`}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="submit"
                          disabled={busyAction === `save_${p.id}`}
                          className={BTN_PRIMARY}
                        >
                          <Save size={16} strokeWidth={1.5} /> Save provider
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTestProvider(p.id)}
                          disabled={busyAction === `test_${p.id}`}
                          className={BTN_SECONDARY}
                        >
                          <CheckCircle2 size={16} strokeWidth={1.5} className="text-[#85858B]" />
                          {busyAction === `test_${p.id}` ? "Sending..." : "Send test email"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
          )}

          {settingsSubTab === "brand" && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          <div className="space-y-6">
            {/* Small Signature Card */}
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-[15px] font-medium text-[#EDEDED]">Small signature</h4>
                  <p className="text-[12px] text-[#85858B]">
                    Subtle sign-off below the CTA on every campaign, flow, and abandoned checkout email
                  </p>
                </div>
                <ToggleSwitch
                  id="brand-show-ceo-sig"
                  checked={brandDraft.showCeoSignature}
                  onChange={(val) => setBrandDraft((p) => ({ ...p, showCeoSignature: val }))}
                  label="Include signature"
                  accent="orange"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="brand-ceo-signoff" className={LABEL_CLASS}>Sign-off</label>
                  <input
                    id="brand-ceo-signoff"
                    type="text"
                    value={brandDraft.ceoSignoff}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, ceoSignoff: e.target.value }))}
                    placeholder="Warm regards,"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="brand-ceo-name" className={LABEL_CLASS}>Signature name</label>
                  <input
                    id="brand-ceo-name"
                    type="text"
                    value={brandDraft.ceoName}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, ceoName: e.target.value }))}
                    placeholder="The 0Machine Team"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="brand-ceo-title" className={LABEL_CLASS}>Signature subtitle</label>
                  <input
                    id="brand-ceo-title"
                    type="text"
                    value={brandDraft.ceoTitle}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, ceoTitle: e.target.value }))}
                    placeholder="COOLDELO LABS LLC"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="brand-ceo-note" className={LABEL_CLASS}>Short note (optional)</label>
                  <input
                    id="brand-ceo-note"
                    type="text"
                    value={brandDraft.ceoNote}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, ceoNote: e.target.value }))}
                    placeholder="Built by makers, for makers"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* Company & Footer Card */}
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[15px] font-medium text-[#EDEDED]">Company &amp; footer</h4>
                  <span className="font-mono text-[12px] text-[#85858B]">CAN-SPAM</span>
                </div>
                <p className="text-[12px] text-[#85858B]">
                  Mailing address and support details included in every marketing email footer
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="brand-love-line" className={LABEL_CLASS}>Closing love line</label>
                  <input
                    id="brand-love-line"
                    type="text"
                    value={brandDraft.loveLine}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, loveLine: e.target.value }))}
                    placeholder="Sent with love from 0Machine"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="brand-company-name" className={LABEL_CLASS}>Legal company name</label>
                  <input
                    id="brand-company-name"
                    type="text"
                    value={brandDraft.companyName}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, companyName: e.target.value }))}
                    placeholder="COOLDELO LABS LLC"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="brand-name" className={LABEL_CLASS}>Brand name</label>
                  <input
                    id="brand-name"
                    type="text"
                    value={brandDraft.brandName}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, brandName: e.target.value }))}
                    placeholder="0Machine"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="brand-addr1" className={LABEL_CLASS}>Street address</label>
                  <input
                    id="brand-addr1"
                    type="text"
                    value={brandDraft.addressLine1}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, addressLine1: e.target.value }))}
                    placeholder="1209 Mountain Rd Pl NE, Ste R"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="brand-addr2" className={LABEL_CLASS}>City, State, ZIP, Country</label>
                  <input
                    id="brand-addr2"
                    type="text"
                    value={brandDraft.addressLine2}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, addressLine2: e.target.value }))}
                    placeholder="Albuquerque, NM 87110, United States"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="brand-support-email" className={LABEL_CLASS}>Support email</label>
                  <input
                    id="brand-support-email"
                    type="email"
                    value={brandDraft.supportEmail}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, supportEmail: e.target.value }))}
                    placeholder="support@0machine.com"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="brand-support-phone" className={LABEL_CLASS}>Support phone</label>
                  <input
                    id="brand-support-phone"
                    type="text"
                    value={brandDraft.supportPhone}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, supportPhone: e.target.value }))}
                    placeholder="+1 (917) 814-3657"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="brand-website" className={LABEL_CLASS}>Website URL</label>
                  <input
                    id="brand-website"
                    type="url"
                    value={brandDraft.websiteUrl}
                    onChange={(e) => setBrandDraft((p) => ({ ...p, websiteUrl: e.target.value }))}
                    placeholder="https://www.0machine.com"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-4 border-t border-white/[0.08]">
                <div className="flex-1 sm:max-w-xs">
                  <label htmlFor="brand-test-email" className={LABEL_CLASS}>Test recipient</label>
                  <input
                    id="brand-test-email"
                    type="email"
                    value={testEmailTarget}
                    onChange={(e) => setTestEmailTarget(e.target.value)}
                    placeholder="you@domain.com"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSendDraftTest(brandPreviewSample)}
                    disabled={busyAction === "send_test"}
                    className={BTN_SECONDARY}
                  >
                    <Mail size={16} strokeWidth={1.5} className="text-[#85858B]" /> Send test
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveBrandSettings}
                    disabled={busyAction === "save_brand"}
                    className={BTN_PRIMARY}
                  >
                    <Save size={16} strokeWidth={1.5} />
                    {busyAction === "save_brand" ? "Saving..." : "Save brand & footer"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <InboxPreviewFrame
            fromName={activeFromName}
            fromEmail={activeFromEmail}
            draft={brandPreviewSample}
            brand={brandDraft}
            title="Brand Footer & CEO Signature Live Preview"
            heightClass="h-[640px]"
            className="xl:sticky xl:top-20"
          />
            </div>
          )}
        </div>
      )}

      {selectedContactId && (
        <ContactProfileDrawer
          contactId={selectedContactId}
          accessToken={accessToken}
          onClose={() => setSelectedContactId("")}
          onUpdated={() => loadContactsPage()}
          notify={notify}
        />
      )}

      <AdminAgentDrawer
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        mode="email"
        accessToken={accessToken}
        onExecuteAction={handleExecuteEmailAgentAction}
        notify={notify}
      />
    </div>
  );
}
