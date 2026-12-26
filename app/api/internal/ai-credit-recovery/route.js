import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../../lib/payment-vault';
import { maybeSendRecraftLowBalanceAlert } from '../../../lib/recraft-monitor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ADMIN_EMAILS = new Set([
  'admin@0machine.com',
  'anouarkharbache@gmail.com',
  'cooldelodxf@gmail.com',
  'jocasisto@gmail.com',
  'anwarreal120@gmail.com',
  'admin@cooldelo.com',
  'anouar@cooldelo.com',
  'anouar.kharbache@gmail.com',
]);

async function authorizeRecoveryCaller(req, supabaseAdmin) {
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  // 1. Authorized Vercel Cron / Internal Worker via CRON_SECRET
  const cronSecret = process.env.CRON_SECRET || '';
  if (
    cronSecret &&
    bearerToken &&
    bearerToken.length === cronSecret.length &&
    crypto.timingSafeEqual(Buffer.from(bearerToken), Buffer.from(cronSecret))
  ) {
    return { authorized: true, actor: 'cron' };
  }

  // 2. Authorized Admin JWT
  if (!bearerToken) {
    return { authorized: false, status: 401, error: 'Missing Authorization Bearer token.' };
  }

  const {
    data: { user },
    error,
  } = await supabaseAdmin.auth.getUser(bearerToken);

  if (error || !user?.email) {
    return { authorized: false, status: 401, error: 'Invalid or expired authorization token.' };
  }

  const isAdminClaim = user.app_metadata?.is_admin === true;
  const normalizedEmail = user.email.toLowerCase().trim();
  const isConfirmedAdminEmail =
    Boolean(user.email_confirmed_at) && ADMIN_EMAILS.has(normalizedEmail);

  if (!isAdminClaim && !isConfirmedAdminEmail) {
    return { authorized: false, status: 403, error: 'Administrator or cron privileges required.' };
  }

  return { authorized: true, actor: `admin:${normalizedEmail}` };
}

/**
 * Executes a bounded sweep of `claim_stale_ai_generations` followed by fenced
 * `refund_ai_credits(..., 'recovery', ...)` for confirmed-terminal crashes.
 */
export async function runStaleAiGenerationSweep(supabaseAdmin, options = {}) {
  const batchLimit = Math.min(100, Math.max(1, Number(options.batchLimit) || 25));
  const maxBatches = Math.min(10, Math.max(1, Number(options.maxBatches) || 4));
  const maxAttempts = Math.min(20, Math.max(1, Number(options.maxAttempts) || 5));
  const workerId =
    String(options.workerId || `recovery_${process.pid}_${crypto.randomUUID().slice(0, 8)}`).slice(
      0,
      120
    );

  let afterLeaseUntil = null;
  let afterReferenceId = null;
  let totalScanned = 0;
  let totalClaimed = 0;
  let refundedCount = 0;
  let escalatedManualReviewCount = 0;
  let failedRefundCount = 0;
  const details = [];

  for (let batch = 0; batch < maxBatches; batch += 1) {
    const { data: claimData, error: claimErr } = await supabaseAdmin.rpc(
      'claim_stale_ai_generations',
      {
        p_worker_id: workerId,
        p_limit: batchLimit,
        p_max_attempts: maxAttempts,
        p_after_lease_until: afterLeaseUntil,
        p_after_reference_id: afterReferenceId,
      }
    );

    if (claimErr) {
      throw new Error(`claim_stale_ai_generations failed: ${claimErr.message}`);
    }

    const items = Array.isArray(claimData?.items) ? claimData.items : [];
    totalScanned += Number(claimData?.scanned) || 0;

    for (const item of items) {
      if (item.action === 'escalated_manual_review') {
        escalatedManualReviewCount += 1;
        details.push({
          referenceId: item.reference_id,
          action: 'escalated_manual_review',
        });
        continue;
      }

      if (item.action === 'claimed') {
        totalClaimed += 1;
        const { data: refundRes, error: refundErr } = await supabaseAdmin.rpc('refund_ai_credits', {
          p_user_id: item.user_id,
          p_original_reference_id: item.reference_id,
          p_refund_mode: 'recovery',
          p_worker_id: workerId,
          p_claim_generation: item.claim_generation,
          p_claim_token: item.claim_token,
          p_description: `Automated stale-lease recovery refund (${item.reference_id})`,
        });

        if (refundErr || !refundRes?.success) {
          failedRefundCount += 1;
          details.push({
            referenceId: item.reference_id,
            action: 'refund_failed',
            error: refundErr?.message || refundRes?.code || 'unknown',
          });
        } else {
          refundedCount += 1;
          details.push({
            referenceId: item.reference_id,
            action: refundRes.duplicate ? 'already_refunded' : 'refunded',
            refundedCredits: refundRes.refunded ?? 0,
          });
        }
      }
    }

    const nextCursor = claimData?.next_cursor;
    if (!nextCursor || !nextCursor.lease_until || items.length === 0) {
      break;
    }
    afterLeaseUntil = nextCursor.lease_until;
    afterReferenceId = nextCursor.reference_id || '';
  }

  return {
    ok: true,
    workerId,
    totalScanned,
    totalClaimed,
    refundedCount,
    escalatedManualReviewCount,
    failedRefundCount,
    details,
  };
}

async function handleSweepRequest(req) {
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdminClient();
  } catch (err) {
    console.error('[AI CREDIT RECOVERY INIT ERROR]:', err);
    return NextResponse.json({ error: 'Recovery service unavailable.' }, { status: 500 });
  }

  const auth = await authorizeRecoveryCaller(req, supabaseAdmin);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const summary = await runStaleAiGenerationSweep(supabaseAdmin, {
      workerId: `api_${auth.actor.replace(/[^a-z0-9:_-]/gi, '_').slice(0, 80)}`,
    });

    let recraftMonitor = null;
    try {
      const alertRes = await maybeSendRecraftLowBalanceAlert(supabaseAdmin, {
        trigger: 'daily_cron',
      });
      recraftMonitor = {
        ok: Boolean(alertRes?.snapshot?.ok),
        status: alertRes?.snapshot?.status || null,
        balanceUsd: alertRes?.snapshot?.balanceUsd ?? null,
        creditsUnits: alertRes?.snapshot?.creditsUnits ?? null,
        alertSent: Boolean(alertRes?.sent),
        skippedReason: alertRes?.skippedReason || null,
      };
    } catch (monitorErr) {
      recraftMonitor = {
        ok: false,
        status: null,
        balanceUsd: null,
        creditsUnits: null,
        alertSent: false,
        error: monitorErr?.message || 'monitor_error',
      };
    }

    return NextResponse.json({ ...summary, recraftMonitor });
  } catch (err) {
    console.error('[AI CREDIT RECOVERY ERROR]:', err);
    return NextResponse.json(
      { error: 'Stale AI generation sweep failed.' },
      { status: 500 }
    );
  }
}

export async function GET(req) {
  return handleSweepRequest(req);
}

export async function POST(req) {
  return handleSweepRequest(req);
}
