"use client";
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  ShieldCheck,
  UserPlus,
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  X,
  Lock,
  Pencil,
  RotateCcw,
  Ban,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import {
  ALL_ADMIN_TABS,
  DEFAULT_STAFF_TABS,
  OWNER_EMAILS,
  STAFF_TAB_METADATA,
} from "../lib/admin-roles";

const EASE_CLASS = "transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

const INPUT_CLASS =
  "w-full h-9 rounded-lg bg-[#18181B] border border-white/[0.08] hover:border-white/[0.16] focus:border-[#FE7733]/60 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FE7733]/30 px-3 text-[13px] text-[#EDEDED] placeholder-[#6B6B73] transition-colors duration-150";

const LABEL_CLASS = "block text-[12px] text-[#A1A1A6] mb-2";

const BTN_PRIMARY =
  "h-9 px-4 rounded-lg bg-[#FE7733] hover:bg-[#ff8547] active:scale-[0.98] disabled:bg-[#232326] disabled:text-[#6B6B73] disabled:border disabled:border-white/[0.06] disabled:pointer-events-none text-[#111113] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-[background-color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

const BTN_SECONDARY =
  "h-9 px-4 rounded-lg bg-[#18181B] hover:bg-[#232326] border border-white/[0.08] hover:border-white/[0.16] active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none text-[#EDEDED] text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 transition-[background-color,border-color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

const TAB_LABEL_BY_ID = Object.fromEntries(STAFF_TAB_METADATA.map((t) => [t.id, t.label]));

const PREVIEW_OWNERS = [
  {
    id: "owner:anouarkharbache@gmail.com",
    email: "anouarkharbache@gmail.com",
    fullName: "Founder",
    role: "owner",
    allowedTabs: ALL_ADMIN_TABS,
    active: true,
    isProtectedOwner: true,
    lastSignInAt: null,
  },
  {
    id: "legacy:admin@0machine.com",
    email: "admin@0machine.com",
    fullName: "System Admin",
    role: "admin",
    allowedTabs: ALL_ADMIN_TABS,
    active: true,
    isProtectedOwner: false,
    isLegacy: true,
    lastSignInAt: null,
  },
];

function generateStrongPassword(length = 14) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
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

function RoleLabel({ role }) {
  if (role === "owner") {
    return <span className="font-mono text-[12px] text-[#EDEDED]">Owner</span>;
  }
  if (role === "admin") {
    return <span className="font-mono text-[12px] text-[#A1A1A6]">Admin</span>;
  }
  return <span className="font-mono text-[12px] text-[#85858B]">Staff</span>;
}

function CustomCheckbox({ id, checked, onChange }) {
  return (
    <span className="relative inline-flex items-center justify-center flex-shrink-0">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`w-4 h-4 rounded-[4px] border inline-flex items-center justify-center transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] peer-focus-visible:ring-2 peer-focus-visible:ring-[#FE7733]/50 ${
          checked
            ? "bg-[#FE7733] border-[#FE7733] text-[#111113]"
            : "bg-[#18181B] border-white/[0.16] text-transparent"
        }`}
      >
        <Check size={12} strokeWidth={2.5} />
      </span>
    </span>
  );
}

function formatDateTime(value) {
  if (!value) return "Never";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Never";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function TeamAdminsPanel({ accessToken, currentAdminEmail, showNotification }) {
  const isLocalPreview = !accessToken;
  const [loading, setLoading] = useState(Boolean(accessToken));
  const [busyAction, setBusyAction] = useState("");
  const [members, setMembers] = useState(() => (accessToken ? [] : PREVIEW_OWNERS));
  const [existingUsers, setExistingUsers] = useState([]);

  // Add Member Form
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [newRole, setNewRole] = useState("staff");
  const [newAllowedTabs, setNewAllowedTabs] = useState(() => [...DEFAULT_STAFF_TABS]);

  // One-time created credentials banner (kept purely in client state until dismissed)
  const [createdCreds, setCreatedCreds] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Edit & Delete Confirm states
  const [editingId, setEditingId] = useState("");
  const [editDraft, setEditDraft] = useState(null);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState("");

  const notify = useCallback(
    (msg, type = "success") => {
      if (showNotification) showNotification(msg, type);
    },
    [showNotification]
  );

  const loadTeam = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/team", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load team directory");
      setMembers(json.members || []);
      setExistingUsers(json.existingUsers || []);
    } catch (err) {
      notify(err.message || "Could not load team directory", "error");
    } finally {
      setLoading(false);
    }
  }, [accessToken, notify]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    fetch("/api/admin/team", {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load team directory");
        return json;
      })
      .then((json) => {
        if (cancelled) return;
        setMembers(json.members || []);
        setExistingUsers(json.existingUsers || []);
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || "Could not load team directory", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, notify]);

  const apiPost = async (payload) => {
    if (!accessToken) {
      notify("Sign in with your Owner or Admin account to manage team access", "error");
      return null;
    }
    const res = await fetch("/api/admin/team", {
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

  const matchedExistingUser = useMemo(() => {
    const clean = newEmail.trim().toLowerCase();
    if (!clean) return null;
    return existingUsers.find((u) => u.email === clean) || null;
  }, [newEmail, existingUsers]);

  const stats = useMemo(() => {
    const active = members.filter((m) => m.active);
    const owners = active.filter((m) => m.role === "owner");
    const admins = active.filter((m) => m.role === "admin");
    const staff = active.filter((m) => m.role === "staff");
    return {
      activeCount: active.length,
      ownerCount: owners.length,
      adminCount: admins.length,
      fullAdminCount: owners.length + admins.length,
      staffCount: staff.length,
    };
  }, [members]);

  const toggleTabInList = (list, tabId) => {
    if (list.includes(tabId)) {
      if (list.length <= 1) return list;
      return list.filter((t) => t !== tabId);
    }
    return [...list, tabId];
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail) {
      notify("Enter an email address", "error");
      return;
    }
    if (!matchedExistingUser && newPassword.length < 8) {
      notify("Password must be at least 8 characters for a new user", "error");
      return;
    }
    setBusyAction("add");
    try {
      const res = await apiPost({
        action: "add_member",
        email: cleanEmail,
        fullName: newFullName.trim(),
        password: newPassword,
        role: newRole,
        allowedTabs: newRole === "staff" ? newAllowedTabs : ALL_ADMIN_TABS,
      });
      if (!res) return;
      const loginUrl =
        typeof window !== "undefined" ? `${window.location.origin}/admin` : "https://www.0machine.com/admin";
      if (res.mode === "created" || newPassword) {
        setCreatedCreds({
          url: loginUrl,
          email: cleanEmail,
          password: newPassword,
          role: res.member?.role || newRole,
          mode: res.mode,
        });
        setCopiedCreds(false);
      }
      notify(
        res.mode === "promoted"
          ? `${cleanEmail} promoted to ${newRole === "admin" ? "Full Admin" : "Staff"}`
          : `${cleanEmail} added to Admin Console`
      );
      setNewEmail("");
      setNewFullName("");
      setNewPassword("");
      setNewRole("staff");
      setNewAllowedTabs([...DEFAULT_STAFF_TABS]);
      await loadTeam();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdCreds) return;
    const text = [
      `0Machine Admin Console (${createdCreds.role === "admin" ? "Full Admin" : "Staff"})`,
      `URL: ${createdCreds.url}`,
      `Email: ${createdCreds.email}`,
      `Password: ${createdCreds.password}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      notify("Login details copied");
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      notify("Could not copy automatically", "error");
    }
  };

  const startEditing = (member) => {
    if (editingId === member.id) {
      setEditingId("");
      setEditDraft(null);
      return;
    }
    setEditingId(member.id);
    setShowEditPassword(false);
    setEditDraft({
      id: member.id,
      email: member.email,
      fullName: member.fullName || "",
      role: member.role === "admin" ? "admin" : "staff",
      allowedTabs: member.role === "staff" ? [...(member.allowedTabs || DEFAULT_STAFF_TABS)] : [...DEFAULT_STAFF_TABS],
      active: member.active !== false,
      newPassword: "",
    });
  };

  const handleSaveEdit = async () => {
    if (!editDraft) return;
    if (editDraft.newPassword && editDraft.newPassword.length < 8) {
      notify("New password must be at least 8 characters", "error");
      return;
    }
    setBusyAction(`save_${editDraft.id}`);
    try {
      const res = await apiPost({
        action: "update_member",
        id: editDraft.id,
        email: editDraft.email,
        fullName: editDraft.fullName,
        role: editDraft.role,
        allowedTabs: editDraft.role === "staff" ? editDraft.allowedTabs : ALL_ADMIN_TABS,
        active: editDraft.active,
        newPassword: editDraft.newPassword,
      });
      if (!res) return;
      notify("Team member updated");
      setEditingId("");
      setEditDraft(null);
      await loadTeam();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleToggleRevoke = async (member) => {
    setBusyAction(`toggle_${member.id}`);
    try {
      if (member.active) {
        const res = await apiPost({ action: "revoke_member", id: member.id, email: member.email });
        if (!res) return;
        notify(`${member.email} access revoked immediately`);
      } else {
        const res = await apiPost({
          action: "update_member",
          id: member.id,
          email: member.email,
          role: member.role,
          allowedTabs: member.allowedTabs,
          active: true,
        });
        if (!res) return;
        notify(`${member.email} access restored`);
      }
      await loadTeam();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleDeleteMember = async (member) => {
    setBusyAction(`del_${member.id}`);
    try {
      const res = await apiPost({ action: "delete_member", id: member.id, email: member.email });
      if (!res) return;
      notify(`${member.email} deleted from Admin Console`);
      setConfirmDeleteId("");
      if (editingId === member.id) {
        setEditingId("");
        setEditDraft(null);
      }
      await loadTeam();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBusyAction("");
    }
  };

  const normalizedViewer = String(currentAdminEmail || "").trim().toLowerCase();

  return (
    <div className="space-y-6">
      {isLocalPreview && (
        <div className="bg-[#18181B] border border-white/[0.08] rounded-xl px-4 py-3 text-[13px] text-[#A1A1A6] flex items-center gap-3">
          <AlertTriangle size={16} strokeWidth={1.5} className="text-[#FE7733] flex-shrink-0" />
          <span>
            Preview mode — sign in with your real Owner or Admin account to create users, change roles, or revoke access
          </span>
        </div>
      )}

      {/* 3 Compact KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="text-[12px] text-[#85858B]">Active team</div>
          <div className="text-[28px] leading-none font-medium tabular-nums text-[#EDEDED]">
            {stats.activeCount}
          </div>
          <div className="text-[12px] text-[#85858B] tabular-nums">
            {members.filter((m) => !m.active).length} revoked
          </div>
        </div>
        <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="text-[12px] text-[#85858B]">Full admins</div>
          <div className="text-[28px] leading-none font-medium tabular-nums text-[#EDEDED]">
            {stats.fullAdminCount}
          </div>
          <div className="text-[12px] text-[#85858B] tabular-nums">
            {stats.ownerCount} {stats.ownerCount === 1 ? "owner" : "owners"} · {stats.adminCount}{" "}
            {stats.adminCount === 1 ? "admin" : "admins"}
          </div>
        </div>
        <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="text-[12px] text-[#85858B]">Staff members</div>
          <div
            className={`text-[28px] leading-none font-medium tabular-nums ${
              stats.staffCount > 0 ? "text-[#FE7733]" : "text-[#EDEDED]"
            }`}
          >
            {stats.staffCount}
          </div>
          <div className="text-[12px] text-[#85858B]">
            Restricted to assigned tabs only
          </div>
        </div>
      </div>

      {/* One-time Created Login Banner */}
      {createdCreds && (
        <div className="bg-[#111113] border border-[#4CC38A]/35 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-[14px] font-medium text-[#EDEDED]">
              <StatusDot color="green" />
              <span>Login ready for {createdCreds.email}</span>
            </div>
            <p className="text-[12px] font-mono text-[#A1A1A6] break-all">
              {createdCreds.url} · {createdCreds.email} · {createdCreds.password}
            </p>
            <p className="text-[12px] text-[#85858B]">
              Copy these credentials now — passwords are never stored in plain text or shown again
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button type="button" onClick={handleCopyCredentials} className={BTN_SECONDARY}>
              {copiedCreds ? (
                <Check size={16} strokeWidth={1.5} className="text-[#4CC38A]" />
              ) : (
                <Copy size={16} strokeWidth={1.5} className="text-[#85858B]" />
              )}
              {copiedCreds ? "Copied" : "Copy login"}
            </button>
            <button
              type="button"
              onClick={() => setCreatedCreds(null)}
              aria-label="Dismiss credentials banner"
              className={`${BTN_SECONDARY} px-3`}
            >
              <X size={16} strokeWidth={1.5} className="text-[#85858B]" />
            </button>
          </div>
        </div>
      )}

      {/* Add Admin or Staff Form */}
      <form
        onSubmit={handleAddMember}
        className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h4 className="text-[15px] font-medium text-[#EDEDED]">Add admin or staff</h4>
            <p className="text-[12px] text-[#85858B]">
              Create a new login with Email + Password, or enter an existing 0Machine user email to promote them
            </p>
          </div>

          <div
            role="group"
            aria-label="New member role"
            className="inline-flex rounded-[10px] border border-white/[0.08] bg-[#18181B] p-1 gap-1 self-start"
          >
            {[
              { id: "staff", label: "Staff (custom tabs)" },
              { id: "admin", label: "Full Admin" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setNewRole(opt.id)}
                className={`h-8 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 ${EASE_CLASS} ${
                  newRole === opt.id
                    ? "bg-[#232326] text-[#EDEDED] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    : "text-[#85858B] hover:text-[#EDEDED]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="team-email" className={LABEL_CLASS}>Email address</label>
            <input
              id="team-email"
              type="email"
              autoComplete="off"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="teammate@0machine.com"
              className={`${INPUT_CLASS} font-mono`}
              required
            />
            {matchedExistingUser && (
              <p className="text-[11px] font-mono text-[#4CC38A] mt-1">
                Existing user found — will promote immediately
              </p>
            )}
          </div>

          <div>
            <label htmlFor="team-name" className={LABEL_CLASS}>Full name</label>
            <input
              id="team-name"
              type="text"
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="Alex Martin"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="team-password" className="text-[12px] text-[#A1A1A6]">
                Password {matchedExistingUser ? "(optional)" : ""}
              </label>
              <button
                type="button"
                onClick={() => {
                  setNewPassword(generateStrongPassword());
                  setShowPassword(true);
                }}
                className="text-[11px] font-mono text-[#FE7733] hover:text-[#ff8547] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 rounded-sm"
              >
                Generate
              </button>
            </div>
            <div className="relative">
              <input
                id="team-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={matchedExistingUser ? "Leave blank to keep current password" : "Min 8 characters"}
                className={`${INPUT_CLASS} font-mono pr-9`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-[#85858B] hover:text-[#EDEDED] cursor-pointer focus:outline-none focus-visible:text-[#EDEDED]"
              >
                {showPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
          </div>
        </div>

        {newRole === "staff" ? (
          <div className="pt-4 border-t border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12px] font-medium text-[#A1A1A6]">Allowed tabs for Staff</div>
              <div className="flex items-center gap-2 text-[12px] text-[#85858B]">
                <Lock size={16} strokeWidth={1.5} />
                <span>Blocked: Payment Gateways, API keys, AI Wallets, Discounts, Email Studio, Team</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {STAFF_TAB_METADATA.map((tab) => {
                const checked = newAllowedTabs.includes(tab.id);
                return (
                  <label
                    key={tab.id}
                    htmlFor={`new-tab-${tab.id}`}
                    className={`rounded-lg border px-3 py-2 flex items-center gap-3 cursor-pointer ${EASE_CLASS} ${
                      checked
                        ? "bg-[#18181B] border-[#FE7733]/35"
                        : "bg-[#141416] border-white/[0.08] hover:border-white/[0.16]"
                    }`}
                  >
                    <CustomCheckbox
                      id={`new-tab-${tab.id}`}
                      checked={checked}
                      onChange={() => setNewAllowedTabs((prev) => toggleTabInList(prev, tab.id))}
                    />
                    <span className="min-w-0 flex flex-col">
                      <span className="text-[13px] font-medium text-[#EDEDED]">{tab.label}</span>
                      <span className="text-[12px] text-[#85858B]">{tab.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="pt-4 border-t border-white/[0.08] flex items-center gap-2 text-[12px] text-[#A1A1A6]">
            <ShieldCheck size={16} strokeWidth={1.5} className="text-[#FE7733] flex-shrink-0" />
            <span>Full Admins can access every tab, manage Email Studio &amp; Payment Gateways, and add/revoke team members</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button type="submit" disabled={busyAction === "add"} className={BTN_PRIMARY}>
            <UserPlus size={16} strokeWidth={1.5} />
            {busyAction === "add" ? "Adding..." : "Add member"}
          </button>
        </div>
      </form>

      {/* Team Directory Table */}
      <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[15px] font-medium text-[#EDEDED]">Team directory</h4>
          <span className="font-mono text-[12px] text-[#85858B] tabular-nums">
            {members.length} accounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.08] text-[12px] text-[#85858B]">
                <th className="py-2 pr-4 font-normal">Member</th>
                <th className="py-2 pr-4 font-normal">Role</th>
                <th className="py-2 pr-4 font-normal">Access</th>
                <th className="py-2 pr-4 font-normal">Status</th>
                <th className="py-2 pr-4 font-normal">Last sign-in</th>
                <th className="py-2 font-normal text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading && members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[13px] text-[#85858B]">
                    Loading team directory...
                  </td>
                </tr>
              ) : (
                members.map((m) => {
                  const isSelf = m.email === normalizedViewer;
                  const isEditing = editingId === m.id && editDraft;
                  return (
                    <FragmentRow
                      key={m.id}
                      member={m}
                      isSelf={isSelf}
                      isEditing={isEditing}
                      editDraft={editDraft}
                      setEditDraft={setEditDraft}
                      showEditPassword={showEditPassword}
                      setShowEditPassword={setShowEditPassword}
                      busyAction={busyAction}
                      onStartEdit={() => startEditing(m)}
                      onCancelEdit={() => {
                        setEditingId("");
                        setEditDraft(null);
                      }}
                      onSaveEdit={handleSaveEdit}
                      onToggleRevoke={() => handleToggleRevoke(m)}
                      confirmDelete={confirmDeleteId === m.id}
                      onAskDelete={() => setConfirmDeleteId(m.id)}
                      onCancelDelete={() => setConfirmDeleteId("")}
                      onConfirmDelete={() => handleDeleteMember(m)}
                      toggleTabInList={toggleTabInList}
                    />
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function FragmentRow({
  member: m,
  isSelf,
  isEditing,
  editDraft,
  setEditDraft,
  showEditPassword,
  setShowEditPassword,
  busyAction,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleRevoke,
  confirmDelete,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
  toggleTabInList,
}) {
  const accessSummary =
    m.role === "owner" || m.role === "admin"
      ? "All tabs & settings"
      : (m.allowedTabs || []).map((id) => TAB_LABEL_BY_ID[id] || id).join(", ") || "None";

  return (
    <>
      <tr className="text-[#EDEDED] hover:bg-white/[0.02]">
        <td className="py-3 pr-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[12px] text-[#EDEDED]">{m.email}</span>
              {isSelf && (
                <span className="text-[11px] font-mono text-[#85858B]">(you)</span>
              )}
            </div>
            {m.fullName && <div className="text-[12px] text-[#85858B]">{m.fullName}</div>}
          </div>
        </td>
        <td className="py-3 pr-4">
          <RoleLabel role={m.role} />
        </td>
        <td className="py-3 pr-4 max-w-[264px] text-[12px] text-[#A1A1A6] truncate">
          {accessSummary}
        </td>
        <td className="py-3 pr-4">
          <span className="inline-flex items-center gap-2 text-[12px] text-[#A1A1A6]">
            <StatusDot color={m.active ? "green" : "red"} />
            {m.active ? "Active" : "Revoked"}
          </span>
        </td>
        <td className="py-3 pr-4 font-mono text-[12px] text-[#85858B] tabular-nums">
          {formatDateTime(m.lastSignInAt)}
        </td>
        <td className="py-3 text-right">
          {m.isProtectedOwner || isSelf ? (
            <span className="inline-flex items-center gap-2 text-[12px] font-mono text-[#6B6B73]">
              <Lock size={16} strokeWidth={1.5} /> Protected
            </span>
          ) : confirmDelete ? (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={onCancelDelete}
                className="h-7 px-2.5 rounded-md bg-[#18181B] border border-white/[0.08] text-[12px] text-[#A1A1A6] hover:text-[#EDEDED] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmDelete}
                disabled={busyAction === `del_${m.id}`}
                className="h-7 px-2.5 rounded-md bg-[#E5484D] hover:bg-[#dc3c41] text-[12px] font-medium text-white cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5484D]/50"
              >
                {busyAction === `del_${m.id}` ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-3">
              <button
                type="button"
                onClick={onStartEdit}
                className="text-[12px] text-[#A1A1A6] hover:text-[#EDEDED] inline-flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 rounded-sm"
              >
                <Pencil size={16} strokeWidth={1.5} /> Edit
              </button>
              <button
                type="button"
                onClick={onToggleRevoke}
                disabled={busyAction === `toggle_${m.id}`}
                className={`text-[12px] inline-flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE7733]/50 rounded-sm ${
                  m.active
                    ? "text-[#A1A1A6] hover:text-[#EDEDED]"
                    : "text-[#4CC38A] hover:text-[#6ee7b7]"
                }`}
              >
                {m.active ? (
                  <>
                    <Ban size={16} strokeWidth={1.5} /> Revoke
                  </>
                ) : (
                  <>
                    <RotateCcw size={16} strokeWidth={1.5} /> Restore
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onAskDelete}
                disabled={busyAction === `del_${m.id}`}
                className="text-[12px] text-[#A1A1A6] hover:text-[#E5484D] inline-flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5484D]/50 rounded-sm"
              >
                <Trash2 size={16} strokeWidth={1.5} /> Delete
              </button>
            </div>
          )}
        </td>
      </tr>

      {isEditing && (
        <tr>
          <td colSpan={6} className="bg-[#0D0D0F] p-5 border-t border-white/[0.06]">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor={`edit-name-${m.id}`} className={LABEL_CLASS}>Full name</label>
                  <input
                    id={`edit-name-${m.id}`}
                    type="text"
                    value={editDraft.fullName}
                    onChange={(e) => setEditDraft((p) => ({ ...p, fullName: e.target.value }))}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor={`edit-role-${m.id}`} className={LABEL_CLASS}>Role</label>
                  <select
                    id={`edit-role-${m.id}`}
                    value={editDraft.role}
                    disabled={isSelf}
                    onChange={(e) => setEditDraft((p) => ({ ...p, role: e.target.value }))}
                    className={INPUT_CLASS}
                  >
                    <option value="staff">Staff (custom tabs)</option>
                    <option value="admin">Full Admin</option>
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor={`edit-pass-${m.id}`} className="text-[12px] text-[#A1A1A6]">
                      Reset password (optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setEditDraft((p) => ({ ...p, newPassword: generateStrongPassword() }));
                        setShowEditPassword(true);
                      }}
                      className="text-[11px] font-mono text-[#FE7733] hover:text-[#ff8547] cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id={`edit-pass-${m.id}`}
                      type={showEditPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={editDraft.newPassword}
                      onChange={(e) => setEditDraft((p) => ({ ...p, newPassword: e.target.value }))}
                      placeholder="Leave blank to keep current"
                      className={`${INPUT_CLASS} font-mono pr-9`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword((v) => !v)}
                      aria-label={showEditPassword ? "Hide password" : "Show password"}
                      className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-[#85858B] hover:text-[#EDEDED] cursor-pointer focus:outline-none focus-visible:text-[#EDEDED]"
                    >
                      {showEditPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
                    </button>
                  </div>
                </div>
              </div>

              {editDraft.role === "staff" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {STAFF_TAB_METADATA.map((tab) => {
                    const checked = editDraft.allowedTabs.includes(tab.id);
                    return (
                      <label
                        key={tab.id}
                        htmlFor={`edit-tab-${m.id}-${tab.id}`}
                        className={`rounded-lg border px-3 py-2 flex items-center gap-2 text-[12px] cursor-pointer ${EASE_CLASS} ${
                          checked
                            ? "bg-[#18181B] border-[#FE7733]/35 text-[#EDEDED]"
                            : "bg-[#141416] border-white/[0.08] text-[#85858B] hover:border-white/[0.16]"
                        }`}
                      >
                        <CustomCheckbox
                          id={`edit-tab-${m.id}-${tab.id}`}
                          checked={checked}
                          onChange={() =>
                            setEditDraft((p) => ({
                              ...p,
                              allowedTabs: toggleTabInList(p.allowedTabs, tab.id),
                            }))
                          }
                        />
                        <span>{tab.label}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {!isSelf && !m.isProtectedOwner ? (
                  confirmDelete ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onCancelDelete}
                        className={BTN_SECONDARY}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={onConfirmDelete}
                        disabled={busyAction === `del_${m.id}`}
                        className="h-9 px-4 rounded-lg bg-[#E5484D] hover:bg-[#dc3c41] text-[13px] font-medium text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={16} strokeWidth={1.5} />
                        {busyAction === `del_${m.id}` ? "Deleting..." : "Confirm delete"}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onAskDelete}
                      className="h-9 px-4 rounded-lg bg-[#18181B] hover:bg-[#E5484D]/15 border border-white/[0.08] hover:border-[#E5484D]/40 text-[13px] font-medium text-[#A1A1A6] hover:text-[#E5484D] inline-flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5484D]/50"
                    >
                      <Trash2 size={16} strokeWidth={1.5} /> Delete
                    </button>
                  )
                ) : (
                  <span />
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={onCancelEdit} className={BTN_SECONDARY}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onSaveEdit}
                    disabled={busyAction === `save_${m.id}`}
                    className={BTN_PRIMARY}
                  >
                    <KeyRound size={16} strokeWidth={1.5} />
                    {busyAction === `save_${m.id}` ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
