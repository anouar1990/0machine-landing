"use client";
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Send,
  Sparkles,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Mail,
  Users,
  Layers,
  Clock,
  Server,
  Trash2,
  Play,
  Eye,
  Lock,
  ShieldCheck,
  Search,
  Save,
  ChevronDown,
  ChevronUp,
  ShoppingCart,
} from "lucide-react";

const SUB_TABS = [
  { id: "overview", label: "Overview & Queue", icon: Layers },
  { id: "flows", label: "Flows (3 Ready)", icon: Clock },
  { id: "campaigns", label: "Campaigns & AI Writer", icon: Sparkles },
  { id: "contacts", label: "Contacts (CSV)", icon: Users },
  { id: "providers", label: "Providers (6)", icon: Server },
];

function buildPreviewHtml(draft) {
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const pers = (s) => String(s ?? "").replace(/\{\{\s*first_name\s*\}\}/gi, "Alex");
  const paragraphs = Array.isArray(draft?.bodyParagraphs)
    ? draft.bodyParagraphs
    : String(draft?.bodyParagraphs ?? "")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
  const pHtml = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#CBD5E1;">${esc(pers(p)).replace(/\n/g, "<br/>")}</p>`
    )
    .join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="margin:0;padding:18px;background:#111113;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F8FAFC;">
  <div style="max-width:540px;margin:0 auto;background:#18181B;border:1px solid #27272A;border-radius:14px;overflow:hidden;">
    <div style="padding:18px 22px;border-bottom:1px solid #27272A;display:flex;justify-content:space-between;align-items:center;">
      <span style="font-size:16px;font-weight:900;color:#fff;"><span style="color:#FE7733;">0</span>MACHINE</span>
      <span style="font-size:9px;font-weight:700;letter-spacing:.08em;color:#FE7733;background:rgba(254,119,51,.14);border:1px solid rgba(254,119,51,.35);padding:3px 8px;border-radius:999px;text-transform:uppercase;">${esc(pers(draft?.badge || "0MACHINE"))}</span>
    </div>
    <div style="padding:22px;">
      <h2 style="margin:0 0 14px;font-size:20px;line-height:1.25;font-weight:800;color:#fff;">${esc(pers(draft?.headline || draft?.subject || "Preview Headline"))}</h2>
      ${pHtml || '<p style="color:#71717A;font-size:13px;">Write body paragraphs to preview here.</p>'}
      <div style="margin-top:20px;">
        <span style="display:inline-block;padding:11px 20px;background:#FE7733;color:#111113;font-weight:700;font-size:13px;border-radius:10px;">${esc(pers(draft?.ctaLabel || "Open 0Machine →"))}</span>
      </div>
    </div>
    <div style="padding:14px 20px;background:#111113;border-top:1px solid #27272A;text-align:center;font-size:11px;color:#71717A;">
      Cut the Beaver · 0Machine Workshop OS · <span style="text-decoration:underline;">Unsubscribe in 1 click</span>
    </div>
  </div></body></html>`;
}

function parseQuickCsvStats(raw) {
  const lines = String(raw || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { lines: 0, emails: 0 };
  const emailRegex = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
  const set = new Set();
  for (const line of lines) {
    const match = line.match(emailRegex);
    if (match) set.add(match[0].toLowerCase());
  }
  return { lines: lines.length, emails: set.size };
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
    tags: ["past_buyer", "checkout_lead", "paid_customer"],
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

  // Preview mode fallback flag
  const isLocalPreview = !accessToken;

  // Dispatch progress
  const [autoDispatching, setAutoDispatching] = useState(false);
  const [dispatchStatus, setDispatchStatus] = useState("");

  // Flows UI
  const [expandedFlowId, setExpandedFlowId] = useState("past_buyers_launch");
  const [activeStepIdxByFlow, setActiveStepIdxByFlow] = useState({});
  const [enrollTag, setEnrollTag] = useState("past_buyer");
  const [enrollDailyCap, setEnrollDailyCap] = useState(500);
  const [flowAiPrompt, setFlowAiPrompt] = useState("");

  // Campaigns & Groq AI Writer
  const [aiGoal, setAiGoal] = useState("Past-Buyer Launch Offer");
  const [aiLanguage, setAiLanguage] = useState("English");
  const [aiPrompt, setAiPrompt] = useState(
    "Write a warm 48-hour 25% off launch offer for our 4,000 past woodworking & laser design buyers introducing 0Machine Studio, Nesting, and LaserAI."
  );
  const [campaignDraft, setCampaignDraft] = useState({
    name: "Past Buyers VIP Offer",
    targetTag: "past_buyer",
    dailyCap: 500,
    badge: "VIP OFFER",
    subject: "A special thank-you gift for your workshop, {{first_name}}",
    previewText: "Make your own laser designs, nest plywood tight, and quote jobs fast.",
    headline: "We built 0Machine for makers like you",
    bodyText:
      "You bought designs from us before — thank you for being part of the community.\n\nInstead of buying ready-made files one by one, 0Machine lets you generate your own clean vectors, pack every sheet to stop wasting wood, and price every order with confidence.\n\nAs a returning maker, you can jump in today with our special launch rate.",
    ctaLabel: "Claim Returning-Maker Access →",
    ctaUrl: "https://www.0machine.com/#pricing",
  });
  const [testEmailTarget, setTestEmailTarget] = useState(adminEmail || "");

  // Contacts CSV Import
  const [csvText, setCsvText] = useState("");
  const [importTag, setImportTag] = useState("past_buyer");
  const [contactSearch, setContactSearch] = useState("");
  const [contactTagFilter, setContactTagFilter] = useState("all");

  // Providers drafts
  const [providerDrafts, setProviderDrafts] = useState({});
  const [expandedProviderId, setExpandedProviderId] = useState("aws_ses");

  const csvPreviewStats = useMemo(() => parseQuickCsvStats(csvText), [csvText]);

  const effectiveTestEmail = testEmailTarget || adminEmail || "";

  const notify = useCallback(
    (msg, type = "success") => {
      if (showNotification) showNotification(msg, type);
    },
    [showNotification]
  );

  const loadData = useCallback(
    async ({ q = contactSearch, tag = contactTagFilter } = {}) => {
      if (!accessToken) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (tag && tag !== "all") params.set("tag", tag);
        const res = await fetch(`/api/admin/email?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load Email Studio.");
        setData(json);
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
      } catch (err) {
        notify(err.message || "Could not load Email Studio", "error");
      } finally {
        setLoading(false);
      }
    },
    [accessToken, contactSearch, contactTagFilter, notify]
  );

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (contactSearch.trim()) params.set("q", contactSearch.trim());
    if (contactTagFilter && contactTagFilter !== "all") params.set("tag", contactTagFilter);
    fetch(`/api/admin/email?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load Email Studio.");
        return json;
      })
      .then((json) => {
        if (cancelled) return;
        setData(json);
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
  }, [accessToken, contactSearch, contactTagFilter, notify]);

  const apiPost = async (url, payload) => {
    if (!accessToken) {
      notify("Sign in with your real Admin account to execute live email actions.", "error");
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
      const res = await apiPost("/api/admin/email", { action: "dispatch_batch", batchSize: 40 });
      if (!res) return;
      notify(
        `Dispatched: ${res.sent} sent, ${res.failed} failed, ${res.skipped} skipped (${res.remainingDue} due remaining).`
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
      notify("Sign in with your real Admin account to auto-send.", "error");
      return;
    }
    setAutoDispatching(true);
    let totalSent = 0;
    let totalFailed = 0;
    let totalSkipped = 0;
    try {
      for (let round = 0; round < 30; round += 1) {
        const res = await apiPost("/api/admin/email", { action: "dispatch_batch", batchSize: 40 });
        if (!res) break;
        totalSent += res.sent || 0;
        totalFailed += res.failed || 0;
        totalSkipped += res.skipped || 0;
        setDispatchStatus(
          `Round ${round + 1}: ${totalSent} sent · ${totalFailed} failed · ${res.remainingDue} due left`
        );
        if (!res.processed || res.remainingDue === 0) break;
      }
      notify(`Auto-send finished: ${totalSent} sent, ${totalFailed} failed, ${totalSkipped} skipped.`);
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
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
      notify(`${res.provider.displayName} settings saved & encrypted.`);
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
      notify(`Test email sent via ${res.provider} to ${res.toEmail}.`);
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
    reader.onload = () => setCsvText(String(reader.result || ""));
    reader.readAsText(file);
  };

  const handleImportContacts = async () => {
    if (!csvText.trim()) {
      notify("Upload a CSV file or paste email rows first.", "error");
      return;
    }
    setBusyAction("import");
    try {
      const res = await apiPost("/api/admin/email", {
        action: "import_contacts",
        csvText,
        tag: importTag || "past_buyer",
      });
      if (!res) return;
      notify(
        `Imported ${res.importedCount} contacts (tag: ${res.tag}). Skipped ${res.duplicateCount} duplicates, ${res.invalidCount} invalid.`
      );
      setCsvText("");
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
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
      notify(`${flow.name} is now ${!flow.enabled ? "ACTIVE" : "PAUSED"}.`);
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
      notify(`Saved edits for ${flow.name}.`);
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleEnrollFlow = async (flowId) => {
    setBusyAction(`enroll_${flowId}`);
    try {
      const res = await apiPost("/api/admin/email", {
        action: "enroll_flow",
        flowId,
        tag: enrollTag,
        dailyCap: Number(enrollDailyCap) || 500,
      });
      if (!res) return;
      notify(
        `Enrolled ${res.contactsCount} contacts (${res.queuedRows} emails queued over ~${res.estimatedDays} days at ${res.dailyCap}/day).`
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
      notify("Type instructions for Groq AI first.", "error");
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
        nextSteps[stepIdx] = {
          ...nextSteps[stepIdx],
          ...res.draft,
        };
        return { ...f, steps: nextSteps };
      });
      setData((prev) => ({ ...prev, flows: nextFlows }));
      setFlowAiPrompt("");
      notify(`Groq AI (${res.model}) rewrote Step ${stepIdx + 1}. Click "Save Flow" to keep it.`);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleGenerateCampaignWithGroq = async () => {
    if (!aiPrompt.trim()) {
      notify("Describe the email offer first.", "error");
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
      notify(`Groq AI (${res.model}) generated your email draft!`);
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
      });
      if (!res) return;
      notify(`Test email sent via ${res.provider} to ${res.toEmail}.`);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleCreateAndQueueCampaign = async () => {
    setBusyAction("create_campaign");
    try {
      const paragraphs = String(campaignDraft.bodyText || "")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
      const created = await apiPost("/api/admin/email", {
        action: "create_campaign",
        name: campaignDraft.name,
        targetTag: campaignDraft.targetTag,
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
        dailyCap: Number(campaignDraft.dailyCap) || 500,
      });
      if (!queued) return;
      notify(
        `Campaign queued for ${queued.totalRecipients} contacts (~${queued.estimatedDays} days at ${queued.dailyCap}/day).`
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
      notify(`Contact marked ${status}.`);
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleDeleteContact = async (id) => {
    try {
      const res = await apiPost("/api/admin/email", { action: "delete_contact", id });
      if (!res) return;
      notify("Contact deleted.");
      await loadData();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const activeProvider = useMemo(
    () => data.providers.find((p) => p.isActive) || data.providers.find((p) => p.enabled) || null,
    [data.providers]
  );

  const campaignPreviewHtml = useMemo(
    () =>
      buildPreviewHtml({
        badge: campaignDraft.badge,
        headline: campaignDraft.headline,
        subject: campaignDraft.subject,
        bodyParagraphs: campaignDraft.bodyText,
        ctaLabel: campaignDraft.ctaLabel,
      }),
    [campaignDraft]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-white font-[Outfit] flex items-center gap-2.5">
            <Send size={20} className="text-[#FE7733]" />
            <span>0Machine Email Studio</span>
          </h3>
          <p className="text-xs text-gray-400 mt-1 max-w-2xl leading-relaxed">
            Built-in mini email sender for your 4,000+ past buyers with automatic warm-up throttling,
            Stripe abandoned checkout recovery, <strong className="text-[#B1FA63]">6 provider failover</strong>{" "}
            (AWS SES, Resend, Brevo, SendGrid, Postmark, Mailgun), and{" "}
            <strong className="text-white">Groq AI</strong> offer writing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-[#18181B] border border-white/[0.08] text-xs font-mono text-gray-300 flex items-center gap-2">
            <Server size={13} className="text-[#B1FA63]" />
            <span>{activeProvider ? `${activeProvider.displayName} (${activeProvider.sentToday}/${activeProvider.dailyLimit})` : "AWS SES (default)"}</span>
          </div>
          <button
            type="button"
            onClick={() => loadData()}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-[#18181B] border border-white/[0.08] hover:border-white/20 text-xs text-gray-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {isLocalPreview && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-200 flex items-center gap-2">
          <AlertTriangle size={14} className="flex-shrink-0" />
          <span>
            Localhost preview mode detected — sign in with your real Admin account to load live Supabase
            contacts, save encrypted API keys, run Groq AI, or send emails.
          </span>
        </div>
      )}

      {/* Sub-tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? "bg-[#FE7733] text-[#111113] font-semibold"
                  : "bg-[#111113] border border-white/[0.08] text-gray-300 hover:text-white hover:border-white/20"
              }`}
            >
              <Icon size={14} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================================== */}
      {/* 1. OVERVIEW & QUEUE                  */}
      {/* ==================================== */}
      {subTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-gray-400">Subscribed Contacts</div>
              <div className="text-2xl font-bold text-white mt-1">{data.stats.subscribedContacts.toLocaleString()}</div>
              <div className="text-[11px] text-gray-500 mt-1">{data.stats.unsubscribedContacts} unsubscribed / suppressed</div>
            </div>
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-gray-400">Queued / Due Now</div>
              <div className="text-2xl font-bold text-[#FE7733] mt-1">{data.stats.dueQueueCount.toLocaleString()}</div>
              <div className="text-[11px] text-gray-500 mt-1">{data.stats.pendingQueueCount.toLocaleString()} total pending</div>
            </div>
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-gray-400">Sent Total</div>
              <div className="text-2xl font-bold text-[#B1FA63] mt-1">{data.stats.sentQueueCount.toLocaleString()}</div>
              <div className="text-[11px] text-gray-500 mt-1">{data.stats.failedQueueCount} failed</div>
            </div>
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                <ShoppingCart size={12} /> Recovered Checkouts
              </div>
              <div className="text-2xl font-bold text-white mt-1">${data.stats.recoveredRevenueUsd.toFixed(2)}</div>
              <div className="text-[11px] text-gray-500 mt-1">{data.stats.recoveredCount} recovered · {data.stats.openCheckoutsCount} open</div>
            </div>
          </div>

          {/* Queue Controls */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-semibold text-white">Send Engine &amp; Daily Cron</h4>
              <p className="text-xs text-gray-400 mt-1">
                Automated cron runs daily at <code className="text-gray-200">14:00 UTC</code> via{" "}
                <code className="text-gray-200">/api/internal/email-dispatch</code>. You can also drain due emails immediately below.
              </p>
              {dispatchStatus && (
                <p className="text-xs font-mono text-[#B1FA63] mt-2">{dispatchStatus}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={handleDispatchBatch}
                disabled={busyAction === "dispatch" || autoDispatching}
                className="px-4 py-2 rounded-lg bg-[#18181B] border border-white/15 hover:border-white/30 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
              >
                <Send size={13} />
                {busyAction === "dispatch" ? "Sending..." : "Dispatch Batch (40)"}
              </button>
              <button
                type="button"
                onClick={handleAutoSendAllDue}
                disabled={autoDispatching}
                className="px-4 py-2 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] text-xs font-bold text-[#111113] flex items-center gap-2 cursor-pointer"
              >
                <Play size={13} />
                {autoDispatching ? "Auto-Sending..." : "Auto-Send All Due"}
              </button>
            </div>
          </div>

          {/* Recent Abandoned Checkouts */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
            <h4 className="text-sm font-semibold text-white mb-3">Recent Abandoned Checkouts</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-gray-400">
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Value</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.abandonedCheckouts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-gray-500">
                        No abandoned Stripe checkouts recorded yet. New checkouts are tracked automatically.
                      </td>
                    </tr>
                  ) : (
                    data.abandonedCheckouts.map((ch) => (
                      <tr key={ch.id} className="text-gray-300">
                        <td className="py-2.5 pr-4 font-mono">{ch.email}</td>
                        <td className="py-2.5 pr-4">{ch.plan_key}</td>
                        <td className="py-2.5 pr-4 font-mono">${Number(ch.amount_usd || 0).toFixed(2)}</td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                              ch.status === "recovered"
                                ? "bg-[#B1FA63]/15 text-[#B1FA63]"
                                : ch.status === "open"
                                ? "bg-[#FE7733]/15 text-[#FE7733]"
                                : "bg-white/10 text-gray-300"
                            }`}
                          >
                            {ch.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-gray-500">{new Date(ch.created_at).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Send Queue Log */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
            <h4 className="text-sm font-semibold text-white mb-3">Recent Send Queue Activity</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-gray-400">
                    <th className="py-2 pr-4">Recipient</th>
                    <th className="py-2 pr-4">Source</th>
                    <th className="py-2 pr-4">Subject</th>
                    <th className="py-2 pr-4">Provider</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Scheduled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.recentLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-gray-500">
                        Queue is empty. Import your 4,000 contacts and enroll them in a flow or campaign.
                      </td>
                    </tr>
                  ) : (
                    data.recentLogs.map((log) => (
                      <tr key={log.id} className="text-gray-300">
                        <td className="py-2.5 pr-4 font-mono">{log.to_email}</td>
                        <td className="py-2.5 pr-4 text-gray-400">{log.source_type}</td>
                        <td className="py-2.5 pr-4 max-w-[240px] truncate">{log.subject}</td>
                        <td className="py-2.5 pr-4 font-mono text-gray-400">{log.provider_used || "—"}</td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                              log.status === "sent"
                                ? "bg-[#B1FA63]/15 text-[#B1FA63]"
                                : log.status === "failed"
                                ? "bg-red-500/15 text-red-400"
                                : log.status === "cancelled"
                                ? "bg-white/10 text-gray-400"
                                : "bg-[#FE7733]/15 text-[#FE7733]"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-gray-500">{new Date(log.scheduled_for).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================== */}
      {/* 2. READY-MADE FLOWS                  */}
      {/* ==================================== */}
      {subTab === "flows" && (
        <div className="space-y-4">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-gray-400">Enroll Tag:</span>
              <select
                value={enrollTag}
                onChange={(e) => setEnrollTag(e.target.value)}
                className="bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
              >
                <option value="all">All Subscribed</option>
                {data.tags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <span className="text-gray-400">Warm-up Daily Cap:</span>
              <input
                type="number"
                min={10}
                max={50000}
                value={enrollDailyCap}
                onChange={(e) => setEnrollDailyCap(Number(e.target.value) || 500)}
                className="w-24 bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono"
              />
              <span className="text-gray-500">(4,000 @ {enrollDailyCap}/day ≈ {Math.ceil(4000 / Math.max(10, enrollDailyCap))} days)</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-gray-400">Test email:</span>
              <input
                type="email"
                value={testEmailTarget}
                onChange={(e) => setTestEmailTarget(e.target.value)}
                placeholder="you@domain.com"
                className="w-48 bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
          </div>

          {data.flows.length === 0 && !loading && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-8 text-center text-xs text-gray-400">
              Sign in as Admin to view and edit the 3 seeded flows (Past Buyers Launch, Abandoned Checkout Recovery, Welcome Onboarding).
            </div>
          )}

          {data.flows.map((flow) => {
            const expanded = expandedFlowId === flow.id;
            const steps = Array.isArray(flow.steps) ? flow.steps : [];
            const activeStepIdx = Math.min(activeStepIdxByFlow[flow.id] || 0, Math.max(0, steps.length - 1));
            const activeStep = steps[activeStepIdx] || {};

            return (
              <div key={flow.id} className="bg-[#111113] border border-white/[0.08] rounded-xl overflow-hidden">
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-white">{flow.name}</h4>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          flow.enabled ? "bg-[#B1FA63]/15 text-[#B1FA63]" : "bg-white/10 text-gray-400"
                        }`}
                      >
                        {flow.enabled ? "ACTIVE" : "PAUSED"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#18181B] border border-white/10 text-gray-400">
                        {flow.trigger_type} · {steps.length} emails
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 max-w-2xl">{flow.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleFlow(flow)}
                      disabled={busyAction === `flow_toggle_${flow.id}`}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        flow.enabled
                          ? "bg-white/10 text-white hover:bg-white/15"
                          : "bg-[#B1FA63] text-[#111113]"
                      }`}
                    >
                      {flow.enabled ? "Pause" : "Enable"}
                    </button>
                    {flow.trigger_type === "manual_enroll" && (
                      <button
                        type="button"
                        onClick={() => handleEnrollFlow(flow.id)}
                        disabled={busyAction === `enroll_${flow.id}`}
                        className="px-3 py-1.5 rounded-lg bg-[#FE7733] text-[#111113] text-xs font-bold cursor-pointer"
                      >
                        {busyAction === `enroll_${flow.id}` ? "Enrolling..." : `Enroll "${enrollTag}"`}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedFlowId(expanded ? "" : flow.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#18181B] border border-white/10 text-xs text-gray-300 cursor-pointer flex items-center gap-1"
                    >
                      <Eye size={13} />
                      {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                  </div>
                </div>

                {expanded && steps.length > 0 && (
                  <div className="border-t border-white/[0.08] p-5 bg-[#0D0D0F] space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {steps.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveStepIdxByFlow((p) => ({ ...p, [flow.id]: idx }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                            idx === activeStepIdx
                              ? "bg-[#FE7733]/20 border border-[#FE7733]/50 text-[#FE7733]"
                              : "bg-[#18181B] border border-white/10 text-gray-400"
                          }`}
                        >
                          Email {idx + 1} (+{s.delayHours}h)
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                      <div className="space-y-3">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={flowAiPrompt}
                            onChange={(e) => setFlowAiPrompt(e.target.value)}
                            placeholder="Tell Groq AI how to rewrite this step (e.g. add 25% discount)..."
                            className="flex-1 bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleAiRewriteFlowStep(flow, activeStepIdx)}
                            disabled={busyAction === `ai_step_${flow.id}_${activeStepIdx}`}
                            className="px-3 py-2 rounded-lg bg-[#B1FA63] text-[#111113] text-xs font-bold flex items-center gap-1.5 cursor-pointer flex-shrink-0"
                          >
                            <Sparkles size={13} />
                            Rewrite
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] text-gray-400 mb-1">Delay (hours)</label>
                            <input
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
                              className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                            />
                          </div>
                          <div className="col-span-2">
                            <label className="block text-[10px] text-gray-400 mb-1">Badge</label>
                            <input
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
                              className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Subject</label>
                          <input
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
                            className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Headline</label>
                          <input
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
                            className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Body (blank line between paragraphs)</label>
                          <textarea
                            rows={6}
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
                            className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white leading-relaxed"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-gray-400 mb-1">CTA Label</label>
                            <input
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
                              className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-gray-400 mb-1">CTA URL</label>
                            <input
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
                              className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleSaveFlowSteps(flow)}
                            disabled={busyAction === `flow_save_${flow.id}`}
                            className="px-3.5 py-2 rounded-lg bg-[#FE7733] text-[#111113] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Save size={13} /> Save Flow
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendDraftTest(activeStep)}
                            disabled={busyAction === "send_test"}
                            className="px-3.5 py-2 rounded-lg bg-[#18181B] border border-white/15 text-xs text-white flex items-center gap-1.5 cursor-pointer"
                          >
                            <Mail size={13} /> Send Test Email
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl overflow-hidden border border-white/10 bg-[#111113]">
                        <div className="px-3 py-2 bg-[#18181B] border-b border-white/10 text-[11px] text-gray-400">
                          Live Preview — Subject: <strong className="text-white">{activeStep.subject}</strong>
                        </div>
                        <iframe
                          title={`Preview ${flow.id} step ${activeStepIdx}`}
                          srcDoc={buildPreviewHtml(activeStep)}
                          className="w-full h-[460px] border-0 bg-[#111113]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ==================================== */}
      {/* 3. CAMPAIGNS & GROQ AI WRITER        */}
      {/* ==================================== */}
      {subTab === "campaigns" && (
        <div className="space-y-6">
          <div className="bg-[#111113] border border-[#B1FA63]/25 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-[#B1FA63]" />
              <h4 className="text-sm font-bold text-white">Groq AI Email &amp; Offer Writer</h4>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#B1FA63]/10 text-[#B1FA63]">
                qwen3.8-27b + fallback
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] text-gray-400 mb-1">Campaign Goal</label>
                <select
                  value={aiGoal}
                  onChange={(e) => setAiGoal(e.target.value)}
                  className="w-full bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option>Past-Buyer Launch Offer</option>
                  <option>48-Hour Flash Discount</option>
                  <option>New Tool Announcement</option>
                  <option>Abandoned Checkout Follow-Up</option>
                  <option>AI Credits Bonus Promo</option>
                  <option>Customer Reactivation</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-gray-400 mb-1">Output Language</label>
                <select
                  value={aiLanguage}
                  onChange={(e) => setAiLanguage(e.target.value)}
                  className="w-full bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option>English</option>
                  <option>French</option>
                  <option>Spanish</option>
                  <option>Arabic</option>
                  <option>Moroccan Darija</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-gray-400 mb-1">Send Test To</label>
                <input
                  type="email"
                  value={testEmailTarget}
                  onChange={(e) => setTestEmailTarget(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <textarea
                rows={2}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Write in Darija, English, or French: e.g. dir offer dial 30% off l'annual plan l 4000 clients lli chraw mn 3andi..."
                className="flex-1 bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleGenerateCampaignWithGroq}
                disabled={busyAction === "ai_campaign"}
                className="px-5 py-2.5 rounded-lg bg-[#B1FA63] hover:bg-[#c0ff7a] text-[#111113] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer flex-shrink-0"
              >
                <Sparkles size={14} />
                {busyAction === "ai_campaign" ? "Writing..." : "Generate Email with Groq"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <h4 className="text-sm font-bold text-white">Campaign Editor</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-1">
                  <label className="block text-[10px] text-gray-400 mb-1">Campaign Name</label>
                  <input
                    type="text"
                    value={campaignDraft.name}
                    onChange={(e) => setCampaignDraft((p) => ({ ...p, name: e.target.value }))}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-gray-400 mb-1">Target Tag</label>
                  <select
                    value={campaignDraft.targetTag}
                    onChange={(e) => setCampaignDraft((p) => ({ ...p, targetTag: e.target.value }))}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="all">All Subscribed</option>
                    {data.tags.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-gray-400 mb-1">Daily Cap</label>
                  <input
                    type="number"
                    min={10}
                    max={50000}
                    value={campaignDraft.dailyCap}
                    onChange={(e) => setCampaignDraft((p) => ({ ...p, dailyCap: Number(e.target.value) || 500 }))}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-gray-400 mb-1">Badge</label>
                  <input
                    type="text"
                    value={campaignDraft.badge}
                    onChange={(e) => setCampaignDraft((p) => ({ ...p, badge: e.target.value }))}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-gray-400 mb-1">Subject</label>
                  <input
                    type="text"
                    value={campaignDraft.subject}
                    onChange={(e) => setCampaignDraft((p) => ({ ...p, subject: e.target.value }))}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] text-gray-400 mb-1">Headline</label>
                <input
                  type="text"
                  value={campaignDraft.headline}
                  onChange={(e) => setCampaignDraft((p) => ({ ...p, headline: e.target.value }))}
                  className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-gray-400 mb-1">Body Paragraphs</label>
                <textarea
                  rows={7}
                  value={campaignDraft.bodyText}
                  onChange={(e) => setCampaignDraft((p) => ({ ...p, bodyText: e.target.value }))}
                  className="w-full bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white leading-relaxed"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-gray-400 mb-1">CTA Label</label>
                  <input
                    type="text"
                    value={campaignDraft.ctaLabel}
                    onChange={(e) => setCampaignDraft((p) => ({ ...p, ctaLabel: e.target.value }))}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-gray-400 mb-1">CTA URL</label>
                  <input
                    type="url"
                    value={campaignDraft.ctaUrl}
                    onChange={(e) => setCampaignDraft((p) => ({ ...p, ctaUrl: e.target.value }))}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleSendDraftTest(campaignDraft)}
                  disabled={busyAction === "send_test"}
                  className="px-4 py-2 rounded-lg bg-[#18181B] border border-white/15 text-xs text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Mail size={13} /> Send Test to Me
                </button>
                <button
                  type="button"
                  onClick={handleCreateAndQueueCampaign}
                  disabled={busyAction === "create_campaign"}
                  className="px-4 py-2 rounded-lg bg-[#FE7733] text-[#111113] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={13} />
                  {busyAction === "create_campaign" ? "Queueing..." : "Queue Campaign Blast"}
                </button>
              </div>
            </div>

            <div className="bg-[#111113] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 bg-[#18181B] border-b border-white/[0.08] text-xs text-gray-400">
                Live Branded Email Preview
              </div>
              <iframe
                title="Campaign Email Preview"
                srcDoc={campaignPreviewHtml}
                className="w-full flex-1 min-h-[470px] border-0 bg-[#111113]"
              />
            </div>
          </div>

          {/* Past Campaigns */}
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5">
            <h4 className="text-sm font-semibold text-white mb-3">Campaign History</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-gray-400">
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Tag</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Progress</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-gray-500">No campaigns created yet.</td>
                    </tr>
                  ) : (
                    data.campaigns.map((c) => (
                      <tr key={c.id} className="text-gray-300">
                        <td className="py-2.5 pr-4 font-medium text-white">{c.name}</td>
                        <td className="py-2.5 pr-4 font-mono text-gray-400">{c.target_tag}</td>
                        <td className="py-2.5 pr-4 uppercase text-[10px] font-bold text-[#FE7733]">{c.status}</td>
                        <td className="py-2.5 pr-4 font-mono">{c.sent_count}/{c.total_recipients} sent ({c.failed_count} fail)</td>
                        <td className="py-2.5 text-gray-500">{new Date(c.created_at).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================== */}
      {/* 4. CONTACTS & CSV IMPORT             */}
      {/* ==================================== */}
      {subTab === "contacts" && (
        <div className="space-y-6">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Upload size={15} className="text-[#FE7733]" /> Import 4,000+ Past Buyers CSV
                </h4>
                <p className="text-xs text-gray-400 mt-1">
                  Accepts CSV with headers (<code className="text-gray-200">email,first_name,full_name</code>) or one email per line. Deduplicates automatically and preserves unsubscribes.
                </p>
              </div>
              <label className="px-3.5 py-2 rounded-lg bg-[#18181B] border border-white/15 text-xs text-white cursor-pointer flex items-center gap-1.5 flex-shrink-0">
                <Upload size={13} /> Choose .CSV File
                <input type="file" accept=".csv,.txt" onChange={handleCsvFileUpload} className="hidden" />
              </label>
            </div>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={"email,first_name\njohn@example.com,John\nsarah@woodshop.com,Sarah"}
              className="w-full bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-gray-400">Tag:</span>
                <input
                  type="text"
                  value={importTag}
                  onChange={(e) => setImportTag(e.target.value)}
                  className="w-36 bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono"
                />
                {csvPreviewStats.lines > 0 && (
                  <span className="text-[#B1FA63] font-mono">
                    Detected ~{csvPreviewStats.emails.toLocaleString()} unique emails across {csvPreviewStats.lines.toLocaleString()} lines
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleImportContacts}
                disabled={busyAction === "import" || csvPreviewStats.emails === 0}
                className="px-4 py-2 rounded-lg bg-[#FE7733] disabled:opacity-50 text-[#111113] text-xs font-bold cursor-pointer"
              >
                {busyAction === "import" ? "Importing..." : `Import Contacts`}
              </button>
            </div>
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-white">Contacts Directory (showing up to 100)</h4>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-2 text-gray-500" />
                  <input
                    type="text"
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    placeholder="Search email..."
                    className="pl-8 pr-3 py-1.5 bg-[#18181B] border border-white/10 rounded-lg text-xs text-white"
                  />
                </div>
                <select
                  value={contactTagFilter}
                  onChange={(e) => setContactTagFilter(e.target.value)}
                  className="bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="all">All Tags</option>
                  {data.tags.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => loadData({ q: contactSearch, tag: contactTagFilter })}
                  className="px-3 py-1.5 rounded-lg bg-[#18181B] border border-white/10 text-xs text-white cursor-pointer"
                >
                  Filter
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-gray-400">
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Tags</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.contacts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-gray-500">No contacts yet. Import your CSV above!</td>
                    </tr>
                  ) : (
                    data.contacts.map((c) => (
                      <tr key={c.id} className="text-gray-300">
                        <td className="py-2.5 pr-4 font-mono">{c.email}</td>
                        <td className="py-2.5 pr-4">{c.full_name || c.first_name || "—"}</td>
                        <td className="py-2.5 pr-4">
                          {(c.tags || []).map((t) => (
                            <span key={t} className="inline-block mr-1 px-1.5 py-0.5 rounded bg-white/5 text-[10px] font-mono text-gray-300">
                              {t}
                            </span>
                          ))}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                              c.status === "subscribed" ? "bg-[#B1FA63]/15 text-[#B1FA63]" : "bg-red-500/15 text-red-400"
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateContactStatus(
                                c.id,
                                c.status === "subscribed" ? "unsubscribed" : "subscribed"
                              )
                            }
                            className="text-[11px] text-gray-300 hover:text-white underline cursor-pointer"
                          >
                            {c.status === "subscribed" ? "Unsubscribe" : "Resubscribe"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteContact(c.id)}
                            className="text-red-400 hover:text-red-300 cursor-pointer align-middle"
                            title="Delete contact"
                          >
                            <Trash2 size={13} />
                          </button>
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

      {/* ==================================== */}
      {/* 5. PROVIDERS (6 MAX)                 */}
      {/* ==================================== */}
      {subTab === "providers" && (
        <div className="space-y-4">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-gray-300">
              <Lock size={14} className="text-[#B1FA63]" />
              <span>
                All API keys are encrypted at rest with <strong className="text-[#B1FA63]">AES-256-GCM</strong>. Failover runs automatically by priority if a provider hits 429/5xx or its daily limit.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-400">Test email:</span>
              <input
                type="email"
                value={testEmailTarget}
                onChange={(e) => setTestEmailTarget(e.target.value)}
                className="w-48 bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
          </div>

          {data.providers.length === 0 && !loading && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-8 text-center text-xs text-gray-400">
              Sign in as Admin to configure AWS SES, Resend, Brevo, SendGrid, Postmark, and Mailgun.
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

            return (
              <div key={p.id} className={`rounded-xl border bg-[#111113] ${p.isActive ? "border-[#B1FA63]/40" : "border-white/[0.08]"}`}>
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-white">{p.displayName}</h4>
                      {p.isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-[#B1FA63]/15 text-[#B1FA63] text-[10px] font-bold uppercase">
                          Primary Active
                        </span>
                      )}
                      {p.enabled && !p.isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FE7733]/15 text-[#FE7733] text-[10px] font-bold uppercase">
                          Failover Enabled
                        </span>
                      )}
                      {p.isConfigured ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-semibold flex items-center gap-1">
                          <ShieldCheck size={11} />
                          {p.envFallbackReady ? "Ready (Env Keys)" : "Ready (Vault Keys)"}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-white/5 text-gray-400 text-[10px]">Not Configured</span>
                      )}
                      <span className="text-[11px] font-mono text-gray-500">
                        {p.sentToday}/{p.dailyLimit} today · P{p.priority}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">{p.description}</p>
                    {p.lastError && (
                      <p className="text-[11px] text-red-400 mt-1 font-mono">Last error: {p.lastError}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedProviderId(expanded ? "" : p.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#18181B] border border-white/10 text-xs text-gray-200 cursor-pointer flex items-center gap-1.5 flex-shrink-0"
                  >
                    Configure {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                </div>

                {expanded && (
                  <div className="border-t border-white/[0.08] p-5 bg-[#0D0D0F] space-y-4 text-xs">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.enabled}
                          onChange={(e) =>
                            setProviderDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...draft, enabled: e.target.checked },
                            }))
                          }
                        />
                        Enabled for sending/failover
                      </label>
                      <label className="flex items-center gap-2 text-[#B1FA63] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.isActive}
                          onChange={(e) =>
                            setProviderDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...draft, isActive: e.target.checked, enabled: e.target.checked ? true : draft.enabled },
                            }))
                          }
                        />
                        Set as Primary Active Sender
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">From Name</label>
                        <input
                          type="text"
                          value={draft.fromName}
                          onChange={(e) =>
                            setProviderDrafts((prev) => ({ ...prev, [p.id]: { ...draft, fromName: e.target.value } }))
                          }
                          className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">From Email</label>
                        <input
                          type="email"
                          value={draft.fromEmail}
                          onChange={(e) =>
                            setProviderDrafts((prev) => ({ ...prev, [p.id]: { ...draft, fromEmail: e.target.value } }))
                          }
                          className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">Reply-To (optional)</label>
                        <input
                          type="email"
                          value={draft.replyTo}
                          onChange={(e) =>
                            setProviderDrafts((prev) => ({ ...prev, [p.id]: { ...draft, replyTo: e.target.value } }))
                          }
                          className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">Daily Limit (max 50,000)</label>
                        <input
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
                          className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">Failover Priority (1 = highest)</label>
                        <input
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
                          className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono"
                        />
                      </div>
                    </div>

                    {(p.publicFields || []).length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {p.publicFields.map((field) => (
                          <div key={field.key}>
                            <label className="block text-[10px] text-gray-400 mb-1">{field.label}</label>
                            <input
                              type="text"
                              placeholder={field.placeholder}
                              value={draft.publicConfig?.[field.key] || ""}
                              onChange={(e) =>
                                setProviderDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    ...draft,
                                    publicConfig: { ...(draft.publicConfig || {}), [field.key]: e.target.value },
                                  },
                                }))
                              }
                              className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {(p.secretFields || []).length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {p.secretFields.map((field) => (
                          <div key={field.key}>
                            <label className="block text-[10px] text-gray-400 mb-1">
                              {field.label}{" "}
                              {p.secretMasks?.[field.key] && (
                                <span className="text-[#B1FA63] font-mono">(saved: {p.secretMasks[field.key]})</span>
                              )}
                            </label>
                            <input
                              type="password"
                              placeholder={p.secretMasks?.[field.key] ? "Leave blank to keep saved key" : field.placeholder}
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
                              className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="text-[11px] text-gray-500">{p.docsHint}</p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSaveProvider(p.id)}
                        disabled={busyAction === `save_${p.id}`}
                        className="px-4 py-2 rounded-lg bg-[#FE7733] text-[#111113] font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save size={13} /> Save Provider
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTestProvider(p.id)}
                        disabled={busyAction === `test_${p.id}`}
                        className="px-4 py-2 rounded-lg bg-[#18181B] border border-white/15 text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 size={13} />
                        {busyAction === `test_${p.id}` ? "Sending..." : "Send Test Email"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
