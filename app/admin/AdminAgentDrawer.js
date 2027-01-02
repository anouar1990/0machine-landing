"use client";
import { useEffect, useRef, useState } from "react";
import { X, Send, Check, ChevronDown, ChevronUp } from "lucide-react";

const FOCUS_RING =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-colors duration-150";

const MODE_CONFIG = {
  email: {
    title: "Email Agent",
    subtitle: "Groq assistant with live Email Studio metrics and approval cards",
    endpoint: "/api/admin/email/agent",
    placeholder: "Ask for an audit, a promo campaign, or a flow step rewrite",
    starters: [
      "Audit performance & open rates",
      "Draft weekend promo for free_not_paid",
      "Suggest 14-day AWS SES warmup plan",
      "Improve Email 2 of past_buyers_launch",
    ],
  },
  blog: {
    title: "SEO Blog Agent",
    subtitle: "Groq writer with live published slugs and verified tool links",
    endpoint: "/api/admin/blogs/agent",
    placeholder: "Ask for SEO ideas, a full guide, or an update to an existing post",
    starters: [
      "Suggest 5 high-intent SEO blog topics",
      "Write a LightBurn kerf calibration guide",
      "Write a plywood nesting cost-saving guide",
      "Audit my existing blog posts for gaps",
    ],
  },
};

function countWordsFromHtml(html) {
  const plain = String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain ? plain.split(" ").length : 0;
}

function getActionLabel(action) {
  switch (action?.type) {
    case "create_and_queue_campaign":
      return "Create & queue campaign";
    case "enroll_flow":
      return "Enroll flow";
    case "update_flow_step":
      return "Update flow step";
    case "send_test_email":
      return "Send test email";
    case "publish_blog":
      return "Publish article";
    case "update_blog":
      return "Update article";
    case "fill_blog_form":
      return "Load into editor";
    default:
      return "Proposed action";
  }
}

function ActionCard({
  mode,
  action,
  state,
  errorMsg,
  onApprove,
  onLoadEditor,
  onDismiss,
}) {
  const [showRaw, setShowRaw] = useState(false);

  if (state === "dismissed") {
    return (
      <div className="rounded-lg border border-white/[0.06] bg-[#141416] px-3 py-2 text-[12px] text-[#6B6B73]">
        Action dismissed
      </div>
    );
  }

  const isDone = state === "done";
  const isRunning = state === "running";
  const dotColor = isDone ? "bg-[#4CC38A]" : isRunning ? "bg-[#E5A93C]" : "bg-[#FE7733]";
  const isBlog = mode === "blog";
  const wordCount = isBlog ? countWordsFromHtml(action.content) : 0;

  return (
    <div className="rounded-lg border border-white/[0.12] bg-[#18181B] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[12px] font-mono text-[#EDEDED]">
          <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
          {getActionLabel(action)}
        </span>
        {isDone && (
          <span className="inline-flex items-center gap-1 text-[12px] font-mono text-[#4CC38A]">
            <Check size={16} strokeWidth={1.5} /> Done
          </span>
        )}
      </div>

      {!isBlog && action.type === "create_and_queue_campaign" && (
        <div className="space-y-2 text-[12px]">
          <div className="flex flex-wrap gap-3 font-mono text-[#A1A1A6] tabular-nums">
            <span>Audience: <strong className="text-[#EDEDED] font-normal">{action.targetTag}</strong></span>
            <span>Cap: <strong className="text-[#EDEDED] font-normal">{action.dailyCap}/day</strong></span>
            <span>Smart send: <strong className="text-[#EDEDED] font-normal">{action.smartSendHours}h</strong></span>
          </div>
          <div className="rounded-md border border-white/[0.08] bg-[#111113] p-3 space-y-1">
            <div className="text-[#EDEDED] font-medium">{action.subject}</div>
            {action.previewText && (
              <div className="text-[#85858B]">{action.previewText}</div>
            )}
            <div className="pt-2 text-[#A1A1A6] space-y-1 leading-relaxed">
              {(action.bodyParagraphs || []).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="pt-2 font-mono text-[#FE7733]">{action.ctaLabel}</div>
          </div>
        </div>
      )}

      {!isBlog && action.type === "enroll_flow" && (
        <div className="flex flex-wrap gap-3 text-[12px] font-mono text-[#A1A1A6] tabular-nums">
          <span>Flow: <strong className="text-[#EDEDED] font-normal">{action.flowId}</strong></span>
          <span>Target: <strong className="text-[#EDEDED] font-normal">{action.tag}</strong></span>
          <span>Cap: <strong className="text-[#EDEDED] font-normal">{action.dailyCap}/day</strong></span>
          <span>Split: <strong className="text-[#EDEDED] font-normal">{action.splitDays || 0}d</strong></span>
          <span>Smart exit: <strong className="text-[#EDEDED] font-normal">{action.exitOnPaid ? "on" : "off"}</strong></span>
          <span>Smart send: <strong className="text-[#EDEDED] font-normal">{action.smartSendHours}h</strong></span>
        </div>
      )}

      {!isBlog && action.type === "update_flow_step" && (
        <div className="space-y-2 text-[12px]">
          <div className="font-mono text-[#A1A1A6] tabular-nums">
            {action.flowId} · Email {action.stepIndex + 1}
          </div>
          <div className="rounded-md border border-white/[0.08] bg-[#111113] p-3 space-y-1">
            {action.patch?.subject && (
              <div className="text-[#EDEDED] font-medium">{action.patch.subject}</div>
            )}
            {action.patch?.previewText && (
              <div className="text-[#85858B]">{action.patch.previewText}</div>
            )}
            {action.patch?.headline && (
              <div className="text-[#A1A1A6]">{action.patch.headline}</div>
            )}
            {Array.isArray(action.patch?.bodyParagraphs) && (
              <div className="pt-1 text-[#A1A1A6] space-y-1 leading-relaxed">
                {action.patch.bodyParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {!isBlog && action.type === "send_test_email" && (
        <div className="rounded-md border border-white/[0.08] bg-[#111113] p-3 space-y-1 text-[12px]">
          <div className="text-[#EDEDED] font-medium">{action.draft?.subject}</div>
          <div className="text-[#A1A1A6] space-y-1 leading-relaxed">
            {(action.draft?.bodyParagraphs || []).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>
      )}

      {isBlog && (
        <div className="space-y-2 text-[12px]">
          <div className="flex items-start gap-3">
            {action.cover_image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={action.cover_image}
                alt={action.title}
                loading="lazy"
                decoding="async"
                className="w-20 h-14 object-cover rounded-md border border-white/[0.08] shrink-0 bg-[#111113]"
              />
            )}
            <div className="min-w-0 space-y-1">
              <div className="text-[13px] font-medium text-[#EDEDED] leading-snug">
                {action.title}
              </div>
              <div className="font-mono text-[#85858B] truncate tabular-nums">
                /blog/{action.slug} · {wordCount} words
              </div>
              {action.excerpt && (
                <p className="text-[#A1A1A6] leading-relaxed">{action.excerpt}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className={`inline-flex items-center gap-1 text-[12px] text-[#A1A1A6] hover:text-[#EDEDED] cursor-pointer rounded-sm ${FOCUS_RING}`}
          >
            {showRaw ? (
              <ChevronUp size={16} strokeWidth={1.5} />
            ) : (
              <ChevronDown size={16} strokeWidth={1.5} />
            )}
            {showRaw ? "Hide HTML preview" : "Preview HTML"}
          </button>
          {showRaw && (
            <pre className="max-h-48 overflow-auto rounded-md border border-white/[0.08] bg-[#111113] p-3 text-[12px] font-mono text-[#A1A1A6] whitespace-pre-wrap break-words">
              {action.content}
            </pre>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="text-[12px] text-[#E5484D]">{errorMsg}</div>
      )}

      {!isDone && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onApprove}
            disabled={isRunning}
            className={`h-9 px-4 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] disabled:bg-[#232326] disabled:text-[#6B6B73] text-[#111113] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer ${FOCUS_RING}`}
          >
            {isRunning
              ? "Running…"
              : action.type === "publish_blog"
              ? "Approve & publish"
              : action.type === "update_blog"
              ? "Approve & update"
              : action.type === "fill_blog_form"
              ? "Load into editor"
              : "Approve & run"}
          </button>
          {isBlog && action.type !== "fill_blog_form" && (
            <button
              type="button"
              onClick={onLoadEditor}
              disabled={isRunning}
              className={`h-9 px-3 rounded-lg bg-[#111113] hover:bg-[#232326] border border-white/[0.08] hover:border-white/[0.16] text-[#EDEDED] text-[13px] cursor-pointer ${FOCUS_RING}`}
            >
              Load into editor
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            disabled={isRunning}
            className={`h-9 px-3 rounded-lg text-[#85858B] hover:text-[#EDEDED] text-[13px] cursor-pointer ${FOCUS_RING}`}
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

export default function AdminAgentDrawer({
  open,
  onClose,
  mode = "email",
  accessToken,
  onExecuteAction,
  notify,
}) {
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG.email;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [actionStates, setActionStates] = useState({});
  const [actionErrors, setActionErrors] = useState({});
  const [viewportBox, setViewportBox] = useState({ height: null, top: 0 });
  const endRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const vv = window.visualViewport;
    let rafId = 0;
    const syncViewport = () => {
      if (!vv) {
        setViewportBox((prev) =>
          prev.height === null && prev.top === 0 ? prev : { height: null, top: 0 }
        );
        return;
      }
      const nextHeight = Math.round(vv.height);
      const nextTop = Math.max(0, Math.round(vv.offsetTop || 0));
      setViewportBox((prev) =>
        prev.height === nextHeight && prev.top === nextTop
          ? prev
          : { height: nextHeight, top: nextTop }
      );
    };

    const scheduleSync = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(syncViewport);
    };

    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };

    scheduleSync();
    window.addEventListener("keydown", onKey);
    vv?.addEventListener("resize", syncViewport);
    vv?.addEventListener("scroll", syncViewport);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      vv?.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("scroll", syncViewport);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open && endRef.current) {
      endRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, messages, sending]);

  if (!open) return null;

  const sendPrompt = async (promptText) => {
    const clean = String(promptText || "").trim();
    if (!clean || sending) return;
    if (!accessToken) {
      notify?.("Sign in with an Admin account to use the AI agent", "error");
      return;
    }

    const userMsg = { id: `u_${Date.now()}`, role: "user", content: clean };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    try {
      const res = await fetch(cfg.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Agent request failed (${res.status})`);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: json.reply || "Done",
          model: json.model || "",
          action: json.action || null,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          content: err.message || "Could not reach the agent right now",
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleRunAction = async (msgId, action, overrideType = "") => {
    setActionStates((prev) => ({ ...prev, [msgId]: "running" }));
    setActionErrors((prev) => ({ ...prev, [msgId]: "" }));
    try {
      await onExecuteAction?.(action, overrideType);
      setActionStates((prev) => ({ ...prev, [msgId]: "done" }));
    } catch (err) {
      setActionStates((prev) => ({ ...prev, [msgId]: "error" }));
      setActionErrors((prev) => ({
        ...prev,
        [msgId]: err?.message || "Action failed",
      }));
    }
  };

  const containerStyle =
    viewportBox.height !== null
      ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px` }
      : { top: 0, bottom: 0, height: "100dvh" };

  return (
    <div
      className="fixed inset-x-0 z-50 flex justify-end overflow-x-hidden"
      style={containerStyle}
    >
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={cfg.title}
        className="relative w-full max-w-full sm:max-w-xl h-full bg-[#111113] sm:border-l border-white/[0.08] flex flex-col overflow-hidden"
      >
        <div
          className="px-4 sm:px-5 pb-4 border-b border-white/[0.08] flex items-start justify-between gap-4 shrink-0"
          style={{ paddingTop: "max(16px, env(safe-area-inset-top, 0px))" }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4CC38A]" />
              <h3 className="text-[15px] font-medium text-[#EDEDED]">{cfg.title}</h3>
            </div>
            <p className="text-[12px] text-[#85858B] mt-1">{cfg.subtitle}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setActionStates({});
                  setActionErrors({});
                }}
                className={`h-8 px-3 rounded-md bg-[#18181B] border border-white/[0.08] hover:border-white/[0.16] text-[12px] text-[#A1A1A6] hover:text-[#EDEDED] cursor-pointer ${FOCUS_RING}`}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${cfg.title}`}
              className={`h-8 w-8 rounded-md bg-[#18181B] border border-white/[0.08] hover:border-white/[0.16] text-[#A1A1A6] hover:text-[#EDEDED] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4">
              <div className="text-[13px] text-[#A1A1A6] leading-relaxed">
                Write in Darija, French, Arabic, or English. Every publish or send action pauses for your approval first.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {cfg.starters.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendPrompt(prompt)}
                    disabled={sending}
                    className={`text-left rounded-lg border border-white/[0.08] bg-[#18181B] hover:border-white/[0.16] px-3 py-3 text-[13px] text-[#EDEDED] cursor-pointer ${FOCUS_RING}`}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col gap-2 ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[92%] min-w-0 break-words overflow-hidden rounded-lg px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-[#27272A] border border-white/[0.12] text-[#EDEDED]"
                      : m.isError
                      ? "bg-[#18181B] border border-white/[0.08] text-[#E5484D]"
                      : "bg-[#18181B] border border-white/[0.08] text-[#EDEDED]"
                  }`}
                >
                  {m.content}
                  {m.model && (
                    <div className="mt-2 text-[12px] font-mono text-[#6B6B73]">
                      {m.model}
                    </div>
                  )}
                </div>
                {m.action && (
                  <div className="w-full">
                    <ActionCard
                      mode={mode}
                      action={m.action}
                      state={actionStates[m.id] || "idle"}
                      errorMsg={actionErrors[m.id] || ""}
                      onApprove={() => handleRunAction(m.id, m.action)}
                      onLoadEditor={() => handleRunAction(m.id, m.action, "fill_blog_form")}
                      onDismiss={() =>
                        setActionStates((prev) => ({ ...prev, [m.id]: "dismissed" }))
                      }
                    />
                  </div>
                )}
              </div>
            ))
          )}
          {sending && (
            <div className="text-[12px] font-mono text-[#85858B]">
              Thinking…
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="px-3 sm:px-4 pt-3 border-t border-white/[0.08] flex items-end gap-2 min-w-0 shrink-0"
          style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom, 0px))" }}
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendPrompt(input);
              }
            }}
            placeholder={cfg.placeholder}
            className="flex-1 min-w-0 w-full rounded-lg bg-[#18181B] border border-white/[0.08] hover:border-white/[0.16] focus:border-[#FE7733]/60 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FE7733]/30 px-3 py-2 text-[16px] sm:text-[13px] leading-snug text-[#EDEDED] placeholder-[#6B6B73] resize-none transition-colors duration-150"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className={`h-10 w-10 sm:h-9 sm:w-9 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] disabled:bg-[#232326] disabled:text-[#6B6B73] text-[#111113] inline-flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
          >
            <Send size={16} strokeWidth={1.5} />
          </button>
        </form>
      </aside>
    </div>
  );
}
