export const RECRAFT_MODEL = "recraftv4_1_flash_v2";
export const RECRAFT_UNITS_PER_USD = 1000;
export const RECRAFT_UNITS_PER_IMAGE = 7;
export const RECRAFT_COST_PER_IMAGE_USD = 0.007;
export const DEFAULT_WARN_UNITS = 2000; // $2.00 (~285 images left)
export const DEFAULT_CRITICAL_UNITS = 500; // $0.50 (~71 images left)
export const ALERT_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours
export const RECRAFT_RECHARGE_URL = "https://www.recraft.ai/profile/api";
export const RECRAFT_ALERT_EVENT_NAME = "recraft_low_balance_alert";

const POST_GEN_THROTTLE_MS = 5 * 60 * 1000;
const SEVERITY_RANK = {
  healthy: 0,
  low: 1,
  critical: 2,
  empty: 3,
};

let _lastPostGenCheckAt = 0;

function parseThresholdUnits(raw, fallback) {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

export function getRecraftThresholds() {
  const warnUnits = parseThresholdUnits(
    process.env.RECRAFT_LOW_BALANCE_WARN_UNITS,
    DEFAULT_WARN_UNITS
  );
  const criticalUnits = parseThresholdUnits(
    process.env.RECRAFT_LOW_BALANCE_CRITICAL_UNITS,
    DEFAULT_CRITICAL_UNITS
  );
  return {
    warnUnits: Math.max(warnUnits, criticalUnits),
    criticalUnits: Math.min(criticalUnits, warnUnits),
  };
}

export function evaluateRecraftStatus(creditsUnits, opts = {}) {
  const defaults = getRecraftThresholds();
  const warnUnits =
    typeof opts.warnUnits === "number" && Number.isFinite(opts.warnUnits)
      ? opts.warnUnits
      : defaults.warnUnits;
  const criticalUnits =
    typeof opts.criticalUnits === "number" && Number.isFinite(opts.criticalUnits)
      ? opts.criticalUnits
      : defaults.criticalUnits;

  const safeUnits = Math.max(0, Math.round(Number(creditsUnits) || 0));
  const balanceUsd = Number((safeUnits / RECRAFT_UNITS_PER_USD).toFixed(2));
  const estimatedImagesRemaining = Math.floor(safeUnits / RECRAFT_UNITS_PER_IMAGE);

  let status = "healthy";
  if (safeUnits <= 0) {
    status = "empty";
  } else if (safeUnits <= criticalUnits) {
    status = "critical";
  } else if (safeUnits <= warnUnits) {
    status = "low";
  }

  return {
    creditsUnits: safeUnits,
    balanceUsd,
    estimatedImagesRemaining,
    warnUnits,
    criticalUnits,
    status,
    needsRecharge: status !== "healthy",
  };
}

export function shouldSendLowBalanceAlert({
  status,
  lastAlert = null,
  nowMs = Date.now(),
  cooldownMs = ALERT_COOLDOWN_MS,
  force = false,
} = {}) {
  if (force === true) return true;
  if (!status || status === "healthy") return false;
  if (!lastAlert || !lastAlert.sentAtMs) return true;

  const elapsed = nowMs - lastAlert.sentAtMs;
  if (elapsed >= cooldownMs) return true;

  const currentRank = SEVERITY_RANK[status] ?? 0;
  const lastRank =
    typeof lastAlert.severityRank === "number"
      ? lastAlert.severityRank
      : (SEVERITY_RANK[lastAlert.status] ?? 0);

  return currentRank > lastRank;
}

export async function fetchRecraftAccountBalance(apiKey) {
  const trimmedKey = String(apiKey || "").trim();
  const thresholds = getRecraftThresholds();
  const fetchedAt = new Date().toISOString();

  if (!trimmedKey) {
    return {
      configured: false,
      ok: false,
      accountName: null,
      accountEmail: null,
      model: RECRAFT_MODEL,
      costPerImageUsd: RECRAFT_COST_PER_IMAGE_USD,
      rechargeUrl: RECRAFT_RECHARGE_URL,
      fetchedAt,
      error: "RECRAFT_API_KEY is not configured.",
      ...evaluateRecraftStatus(0, thresholds),
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch("https://external.api.recraft.ai/v1/users/me", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        configured: true,
        ok: false,
        accountName: null,
        accountEmail: null,
        model: RECRAFT_MODEL,
        costPerImageUsd: RECRAFT_COST_PER_IMAGE_USD,
        rechargeUrl: RECRAFT_RECHARGE_URL,
        fetchedAt,
        error: `Recraft API returned HTTP ${res.status}.`,
        ...evaluateRecraftStatus(0, thresholds),
      };
    }

    const data = await res.json();
    const rawUnits = Number(data?.credits ?? 0);
    return {
      configured: true,
      ok: true,
      accountName: data?.name || null,
      accountEmail: data?.email || null,
      model: RECRAFT_MODEL,
      costPerImageUsd: RECRAFT_COST_PER_IMAGE_USD,
      rechargeUrl: RECRAFT_RECHARGE_URL,
      fetchedAt,
      error: null,
      ...evaluateRecraftStatus(rawUnits, thresholds),
    };
  } catch (err) {
    return {
      configured: true,
      ok: false,
      accountName: null,
      accountEmail: null,
      model: RECRAFT_MODEL,
      costPerImageUsd: RECRAFT_COST_PER_IMAGE_USD,
      rechargeUrl: RECRAFT_RECHARGE_URL,
      fetchedAt,
      error: err?.name === "AbortError" ? "Recraft API balance check timed out." : err?.message || "Recraft API unreachable.",
      ...evaluateRecraftStatus(0, thresholds),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchRecraftUsageStats(supabaseAdmin) {
  const nowMs = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const since30dIso = new Date(nowMs - 30 * dayMs).toISOString();

  const emptyStats = {
    generations24h: 0,
    generations7d: 0,
    generations30d: 0,
    spentUsd24h: 0,
    spentUsd7d: 0,
    spentUsd30d: 0,
    avgDailyGenerations7d: 0,
    lastAlert: null,
  };

  if (!supabaseAdmin) return emptyStats;

  try {
    const [logsRes, alertRes] = await Promise.all([
      supabaseAdmin
        .from("ai_generation_logs")
        .select("created_at")
        .eq("status", "completed")
        .gte("created_at", since30dIso)
        .order("created_at", { ascending: false })
        .limit(5000),
      supabaseAdmin
        .from("analytics_events")
        .select("created_at, metadata")
        .eq("event_name", RECRAFT_ALERT_EVENT_NAME)
        .order("created_at", { ascending: false })
        .limit(1),
    ]);

    let generations24h = 0;
    let generations7d = 0;
    let generations30d = 0;

    if (!logsRes?.error && Array.isArray(logsRes?.data)) {
      const cut24h = nowMs - dayMs;
      const cut7d = nowMs - 7 * dayMs;
      for (const row of logsRes.data) {
        const ts = new Date(row.created_at).getTime();
        if (!Number.isFinite(ts)) continue;
        generations30d += 1;
        if (ts >= cut7d) generations7d += 1;
        if (ts >= cut24h) generations24h += 1;
      }
    }

    let lastAlert = null;
    if (!alertRes?.error && Array.isArray(alertRes?.data) && alertRes.data.length > 0) {
      const latest = alertRes.data[0];
      const sentAtMs = new Date(latest.created_at).getTime();
      const alertStatus = latest.metadata?.status || "low";
      lastAlert = {
        sentAt: latest.created_at,
        sentAtMs: Number.isFinite(sentAtMs) ? sentAtMs : 0,
        status: alertStatus,
        severityRank: SEVERITY_RANK[alertStatus] ?? 0,
        creditsUnits: latest.metadata?.creditsUnits ?? null,
        trigger: latest.metadata?.trigger || null,
        recipient: latest.metadata?.recipient || null,
      };
    }

    const avgDailyGenerations7d = Number((generations7d / 7).toFixed(1));
    return {
      generations24h,
      generations7d,
      generations30d,
      spentUsd24h: Number((generations24h * RECRAFT_COST_PER_IMAGE_USD).toFixed(2)),
      spentUsd7d: Number((generations7d * RECRAFT_COST_PER_IMAGE_USD).toFixed(2)),
      spentUsd30d: Number((generations30d * RECRAFT_COST_PER_IMAGE_USD).toFixed(2)),
      avgDailyGenerations7d,
      lastAlert,
    };
  } catch {
    return emptyStats;
  }
}

export async function getFullRecraftMonitorSnapshot(supabaseAdmin) {
  const [balance, usage] = await Promise.all([
    fetchRecraftAccountBalance(process.env.RECRAFT_API_KEY),
    fetchRecraftUsageStats(supabaseAdmin),
  ]);

  const estimatedDaysRemaining =
    balance.ok && usage.avgDailyGenerations7d > 0
      ? Math.floor(balance.estimatedImagesRemaining / usage.avgDailyGenerations7d)
      : null;

  return {
    ...balance,
    ...usage,
    estimatedDaysRemaining,
    alertRecipient: process.env.ADMIN_ALERT_EMAIL || "anouarkharbache@gmail.com",
    lastAlertSentAt: usage.lastAlert?.sentAt || null,
  };
}

function buildAlertEmailHtml(snapshot, trigger, isTest) {
  const statusColor =
    snapshot.status === "empty" || snapshot.status === "critical"
      ? "#EF4444"
      : snapshot.status === "low"
        ? "#F59E0B"
        : "#B1FA63";
  const statusLabel = isTest
    ? `TEST ALERT · ${String(snapshot.status || "healthy").toUpperCase()}`
    : String(snapshot.status || "low").toUpperCase();

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:32px 16px;background:#09090B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#FAFAFA;">
  <div style="max-width:560px;margin:0 auto;background:#111113;border:1px solid rgba(255,255,255,0.1);border-radius:16px;padding:28px;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
      <span style="font-size:15px;font-weight:800;letter-spacing:1.2px;color:#FE7733;">0MACHINE</span>
      <span style="font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.06);color:${statusColor};border:1px solid ${statusColor};">${statusLabel}</span>
    </div>
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:#FFFFFF;">
      ${isTest ? "Recraft API Alert Test" : snapshot.status === "empty" ? "Recraft API Balance Exhausted" : "Recraft API Balance Running Low"}
    </h1>
    <p style="margin:0 0 20px;font-size:13px;line-height:1.55;color:#A1A1AA;">
      Model <code style="color:#FAFAFA;background:#18181B;padding:2px 6px;border-radius:4px;">${RECRAFT_MODEL}</code> (${snapshot.accountEmail || "active key"}). Recharge soon to avoid interrupting LaserAI Studio generations.
    </p>
    <div style="background:#18181B;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:16px;margin-bottom:20px;">
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <tr>
          <td style="padding:6px 0;color:#A1A1AA;">Remaining Balance</td>
          <td style="padding:6px 0;text-align:right;font-weight:700;color:${statusColor};">$${Number(snapshot.balanceUsd || 0).toFixed(2)} (${snapshot.creditsUnits.toLocaleString()} units)</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#A1A1AA;">Est. Images Left</td>
          <td style="padding:6px 0;text-align:right;font-weight:700;color:#FFFFFF;">~${snapshot.estimatedImagesRemaining.toLocaleString()} images</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#A1A1AA;">7-Day Usage</td>
          <td style="padding:6px 0;text-align:right;color:#E4E4E7;">${snapshot.generations7d} gen (~$${Number(snapshot.spentUsd7d || 0).toFixed(2)})</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#A1A1AA;">Thresholds</td>
          <td style="padding:6px 0;text-align:right;color:#A1A1AA;">Low ≤ $${(snapshot.warnUnits / RECRAFT_UNITS_PER_USD).toFixed(2)} · Critical ≤ $${(snapshot.criticalUnits / RECRAFT_UNITS_PER_USD).toFixed(2)}</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#A1A1AA;">Trigger</td>
          <td style="padding:6px 0;text-align:right;color:#71717A;font-family:monospace;">${trigger}</td>
        </tr>
      </table>
    </div>
    <a href="${RECRAFT_RECHARGE_URL}" style="display:block;text-align:center;background:#FE7733;color:#09090B;font-weight:700;font-size:14px;padding:12px 16px;border-radius:10px;text-decoration:none;margin-bottom:12px;">
      Recharge Recraft API →
    </a>
    <a href="https://www.0machine.com/admin?tab=ai_wallet" style="display:block;text-align:center;color:#A1A1AA;font-size:12px;text-decoration:none;">
      Open 0Machine Admin Console
    </a>
  </div>
</body>
</html>`;
}

async function sendResendEmail({ apiKey, from, to, subject, html }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
      }),
      signal: controller.signal,
    });
    const text = await res.text().catch(() => "");
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return {
      ok: res.ok,
      status: res.status,
      id: json?.id || null,
      error: res.ok ? null : json?.message || text.slice(0, 200) || `Resend HTTP ${res.status}`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function maybeSendRecraftLowBalanceAlert(
  supabaseAdmin,
  { snapshot: providedSnapshot = null, force = false, trigger = "auto" } = {}
) {
  const snapshot = providedSnapshot || (await getFullRecraftMonitorSnapshot(supabaseAdmin));

  if (!snapshot.ok && !force) {
    return {
      attempted: false,
      sent: false,
      skippedReason: "balance_unavailable",
      resendId: null,
      error: snapshot.error || null,
      snapshot,
    };
  }

  const shouldSend = shouldSendLowBalanceAlert({
    status: snapshot.status,
    lastAlert: snapshot.lastAlert,
    nowMs: Date.now(),
    cooldownMs: ALERT_COOLDOWN_MS,
    force,
  });

  if (!shouldSend) {
    return {
      attempted: false,
      sent: false,
      skippedReason: snapshot.status === "healthy" ? "healthy" : "cooldown_active",
      resendId: null,
      error: null,
      snapshot,
    };
  }

  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
  if (!resendApiKey) {
    return {
      attempted: true,
      sent: false,
      skippedReason: "resend_unconfigured",
      resendId: null,
      error: "RESEND_API_KEY is not configured.",
      snapshot,
    };
  }

  const recipient = snapshot.alertRecipient || process.env.ADMIN_ALERT_EMAIL || "anouarkharbache@gmail.com";
  const primaryFrom = process.env.RECRAFT_ALERT_FROM_EMAIL || "0Machine Alerts <alerts@0machine.com>";
  const subjectPrefix = force ? "[TEST] " : snapshot.status === "empty" ? "[URGENT] " : "[ALERT] ";
  const subject = `${subjectPrefix}Recraft V4.1 Flash V2 balance: $${Number(snapshot.balanceUsd || 0).toFixed(2)} (~${snapshot.estimatedImagesRemaining} images left)`;
  const html = buildAlertEmailHtml(snapshot, trigger, force);

  try {
    let sendRes = await sendResendEmail({
      apiKey: resendApiKey,
      from: primaryFrom,
      to: recipient,
      subject,
      html,
    });

    // Retry once via onboarding@resend.dev only if custom sender domain is rejected
    if (
      !sendRes.ok &&
      (sendRes.status === 403 || sendRes.status === 422) &&
      !primaryFrom.includes("onboarding@resend.dev")
    ) {
      sendRes = await sendResendEmail({
        apiKey: resendApiKey,
        from: "0Machine Alerts <onboarding@resend.dev>",
        to: recipient,
        subject,
        html,
      });
    }

    if (!sendRes.ok) {
      return {
        attempted: true,
        sent: false,
        skippedReason: "resend_failed",
        resendId: null,
        error: sendRes.error,
        snapshot,
      };
    }

    if (supabaseAdmin) {
      await supabaseAdmin
        .from("analytics_events")
        .insert({
          event_name: RECRAFT_ALERT_EVENT_NAME,
          page_path: "/admin",
          metadata: {
            status: snapshot.status,
            creditsUnits: snapshot.creditsUnits,
            balanceUsd: snapshot.balanceUsd,
            estimatedImagesRemaining: snapshot.estimatedImagesRemaining,
            trigger,
            recipient,
            resendId: sendRes.id,
            isTest: Boolean(force),
          },
        })
        .catch(() => {});
    }

    return {
      attempted: true,
      sent: true,
      skippedReason: null,
      resendId: sendRes.id,
      error: null,
      snapshot,
    };
  } catch (err) {
    return {
      attempted: true,
      sent: false,
      skippedReason: "resend_exception",
      resendId: null,
      error: err?.message || "Failed to send alert email.",
      snapshot,
    };
  }
}

export async function checkRecraftBalanceAfterGeneration(
  supabaseAdmin,
  { forceCheck = false } = {}
) {
  const now = Date.now();
  if (!forceCheck && now - _lastPostGenCheckAt < POST_GEN_THROTTLE_MS) {
    return { skipped: true, reason: "throttled" };
  }
  _lastPostGenCheckAt = now;

  try {
    return await maybeSendRecraftLowBalanceAlert(supabaseAdmin, {
      trigger: forceCheck ? "generation_error" : "post_generation",
    });
  } catch (err) {
    console.warn("[recraft-monitor] Post-generation balance check failed:", err?.message || err);
    return { skipped: true, reason: "error", error: err?.message || "unknown" };
  }
}
