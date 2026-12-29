"use client";
import { useEffect, useState } from "react";
import { X, Plus } from "lucide-react";
import { normalizeTagName } from "../lib/contacts-csv";

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusIndicator({ status }) {
  const s = String(status || "").toLowerCase();
  const dotColor =
    s === "sent" || s === "recovered"
      ? "bg-[#4CC38A]"
      : s === "pending" || s === "open"
      ? "bg-[#E5A93C]"
      : s === "failed"
      ? "bg-[#E5484D]"
      : "bg-[#6B6B73]";
  return (
    <span className="inline-flex items-center gap-2 text-[12px] font-mono text-[#A1A1A6] capitalize shrink-0">
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      {status}
    </span>
  );
}

const FOCUS_RING =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-colors duration-150";

export default function ContactProfileDrawer({
  contactId,
  accessToken,
  onClose,
  onUpdated,
  notify,
}) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [newTag, setNewTag] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!contactId || !accessToken) return undefined;
    let cancelled = false;
    fetch(`/api/admin/email?contactProfile=${encodeURIComponent(contactId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not load contact profile");
        return json;
      })
      .then((json) => {
        if (!cancelled) {
          setProfile(json.profile || null);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load contact profile");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [contactId, accessToken]);

  useEffect(() => {
    if (!contactId) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [contactId, onClose]);

  if (!contactId) return null;

  const contact = profile?.contact;
  const summary = profile?.summary || { sent: 0, pending: 0, opened: 0, clicked: 0, revenueUsd: 0 };
  const history = profile?.history || [];
  const checkouts = profile?.checkouts || [];
  const tags = Array.isArray(contact?.tags) ? contact.tags : [];

  const updateTags = async (nextTags) => {
    if (!contact) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          action: "update_contact_tags",
          id: contact.id,
          tags: nextTags,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not update tags");
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              contact: { ...prev.contact, tags: json.contact?.tags || nextTags },
            }
          : prev
      );
      setNewTag("");
      if (onUpdated) onUpdated();
    } catch (err) {
      if (notify) notify(err.message || "Failed to update tags", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleAddTag = (e) => {
    e.preventDefault();
    const cleaned = normalizeTagName(newTag, "");
    if (!cleaned || tags.includes(cleaned)) {
      setNewTag("");
      return;
    }
    updateTags([...tags, cleaned]);
  };

  const handleRemoveTag = (tagToRemove) => {
    updateTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleToggleStatus = async () => {
    if (!contact) return;
    const nextStatus = contact.status === "subscribed" ? "unsubscribed" : "subscribed";
    setSaving(true);
    try {
      const res = await fetch("/api/admin/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          action: "update_contact_status",
          id: contact.id,
          status: nextStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not update status");
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              contact: { ...prev.contact, status: nextStatus },
            }
          : prev
      );
      if (notify) notify(`Contact marked ${nextStatus}`, "success");
      if (onUpdated) onUpdated();
    } catch (err) {
      if (notify) notify(err.message || "Status update failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Contact profile"
        className="relative w-full max-w-lg h-full bg-[#111113] border-l border-white/[0.08] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[12px] text-[#85858B]">Contact profile</div>
            <h3 className="text-[15px] font-medium text-[#EDEDED] font-mono truncate mt-1">
              {contact?.email || "Loading…"}
            </h3>
            {contact && (
              <div className="flex flex-wrap items-center gap-2 mt-2 text-[12px] text-[#A1A1A6]">
                <StatusIndicator status={contact.status} />
                <span className="text-[#52525B]">·</span>
                <span className="font-mono text-[#85858B]">{contact.source || "unknown"}</span>
                {(contact.full_name || contact.first_name) && (
                  <>
                    <span className="text-[#52525B]">·</span>
                    <span>{contact.full_name || contact.first_name}</span>
                  </>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact profile"
            className={`h-8 w-8 rounded-md bg-[#18181B] border border-white/[0.08] hover:border-white/[0.16] text-[#A1A1A6] hover:text-[#EDEDED] inline-flex items-center justify-center cursor-pointer shrink-0 ${FOCUS_RING}`}
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {loading ? (
            <div className="text-[13px] text-[#85858B] py-12 text-center">
              Loading contact activity…
            </div>
          ) : error ? (
            <div className="text-[13px] text-[#E5484D] bg-[#18181B] border border-white/[0.08] rounded-lg p-3">
              {error}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 bg-[#18181B] border border-white/[0.08] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
                <div className="p-3">
                  <div className="text-[12px] text-[#85858B]">Sent</div>
                  <div className="text-[18px] font-medium text-[#EDEDED] font-mono tabular-nums mt-1">
                    {summary.sent}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[12px] text-[#85858B]">Opened</div>
                  <div className="text-[18px] font-medium text-[#EDEDED] font-mono tabular-nums mt-1">
                    {summary.opened}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[12px] text-[#85858B]">Clicked</div>
                  <div className="text-[18px] font-medium text-[#FE7733] font-mono tabular-nums mt-1">
                    {summary.clicked}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[12px] text-[#85858B]">Revenue</div>
                  <div className="text-[18px] font-medium text-[#4CC38A] font-mono tabular-nums mt-1">
                    ${Number(summary.revenueUsd || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="bg-[#18181B] border border-white/[0.08] rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] text-[#A1A1A6]">Tags</span>
                  <button
                    type="button"
                    onClick={handleToggleStatus}
                    disabled={saving}
                    className={`text-[12px] text-[#A1A1A6] hover:text-[#EDEDED] underline rounded-sm cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                  >
                    {contact?.status === "subscribed" ? "Unsubscribe" : "Resubscribe"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {tags.length === 0 ? (
                    <span className="text-[12px] text-[#6B6B73]">No tags yet</span>
                  ) : (
                    tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-2 px-2 py-1 rounded-md bg-[#111113] border border-white/[0.08] text-[12px] font-mono text-[#EDEDED]"
                      >
                        {t}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(t)}
                          disabled={saving}
                          aria-label={`Remove tag ${t}`}
                          className={`text-[#85858B] hover:text-[#E5484D] rounded-sm cursor-pointer ${FOCUS_RING}`}
                        >
                          <X size={16} strokeWidth={1.5} />
                        </button>
                      </span>
                    ))
                  )}
                </div>
                <form onSubmit={handleAddTag} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="Add tag"
                    className="flex-1 h-9 rounded-lg bg-[#111113] border border-white/[0.08] hover:border-white/[0.16] focus:border-[#FE7733]/60 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FE7733]/30 px-3 text-[12px] font-mono text-[#EDEDED] placeholder-[#6B6B73] transition-colors duration-150"
                  />
                  <button
                    type="submit"
                    disabled={saving || !newTag.trim()}
                    className={`h-9 px-3 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] disabled:bg-[#232326] disabled:text-[#6B6B73] text-[#111113] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer ${FOCUS_RING}`}
                  >
                    <Plus size={16} strokeWidth={1.5} /> Add
                  </button>
                </form>
              </div>

              {checkouts.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[12px] text-[#A1A1A6]">Checkout history</div>
                  <div className="space-y-2">
                    {checkouts.map((ch) => (
                      <div
                        key={ch.id}
                        className="bg-[#18181B] border border-white/[0.08] rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-[#EDEDED]">{ch.plan_key}</span>
                          <span className="text-[#85858B] font-mono tabular-nums ml-2">
                            ${Number(ch.amount_usd || 0).toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <StatusIndicator status={ch.status} />
                          <span className="text-[12px] font-mono text-[#6B6B73] tabular-nums">
                            {fmtDate(ch.created_at)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[12px] text-[#A1A1A6]">
                  Email timeline ({history.length})
                </div>
                {history.length === 0 ? (
                  <div className="text-[12px] text-[#85858B] bg-[#18181B] border border-white/[0.08] rounded-lg p-4 text-center">
                    No emails queued or sent to this contact yet
                  </div>
                ) : (
                  <div className="space-y-2">
                    {history.map((item) => {
                      const metaParts = [];
                      if (item.openCount > 0) {
                        metaParts.push({
                          key: "open",
                          text: `Opened ${item.openCount}×`,
                          cls: "text-[#EDEDED]",
                        });
                      }
                      if (item.clickCount > 0) {
                        metaParts.push({
                          key: "click",
                          text: `Clicked ${item.clickCount}×`,
                          cls: "text-[#FE7733]",
                        });
                      }
                      if (item.attributedRevenueUsd > 0) {
                        metaParts.push({
                          key: "rev",
                          text: `+$${item.attributedRevenueUsd.toFixed(2)}`,
                          cls: "text-[#4CC38A]",
                        });
                      }
                      return (
                        <div
                          key={item.id}
                          className="bg-[#18181B] border border-white/[0.08] rounded-lg p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="text-[13px] text-[#EDEDED] leading-snug">
                              {item.subject}
                            </div>
                            <StatusIndicator status={item.status} />
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono text-[#85858B] tabular-nums">
                            <span>{item.source_type}</span>
                            <span className="text-[#52525B]">·</span>
                            <span>{fmtDate(item.sent_at || item.scheduled_for)}</span>
                            {item.provider_used && (
                              <>
                                <span className="text-[#52525B]">·</span>
                                <span>{item.provider_used}</span>
                              </>
                            )}
                          </div>
                          {(metaParts.length > 0 || item.last_error) && (
                            <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono tabular-nums">
                              {metaParts.map((m, idx) => (
                                <span key={m.key} className="inline-flex items-center gap-2">
                                  {idx > 0 && <span className="text-[#52525B]">·</span>}
                                  <span className={m.cls}>{m.text}</span>
                                </span>
                              ))}
                              {item.last_error && (
                                <span className="text-[#A1A1A6] font-sans">{item.last_error}</span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
