import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../../lib/payment-vault.js';
import { dispatchEmailQueueBatch } from '../../../lib/email-flows.js';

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

async function authorizeDispatcher(req, supabaseAdmin) {
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  const cronSecret = process.env.CRON_SECRET || '';
  if (
    cronSecret &&
    bearerToken &&
    bearerToken.length === cronSecret.length &&
    crypto.timingSafeEqual(Buffer.from(bearerToken), Buffer.from(cronSecret))
  ) {
    return { authorized: true, actor: 'cron' };
  }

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

async function handleDispatch(req) {
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdminClient();
  } catch (err) {
    console.error('[EMAIL DISPATCH INIT ERROR]:', err?.message || err);
    return NextResponse.json({ error: 'Email dispatch service unavailable.' }, { status: 500 });
  }

  const auth = await authorizeDispatcher(req, supabaseAdmin);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await dispatchEmailQueueBatch(supabaseAdmin, { batchSize: 60 });
    return NextResponse.json({ ...result, actor: auth.actor });
  } catch (err) {
    console.error('[EMAIL DISPATCH ERROR]:', err?.message || err);
    return NextResponse.json({ error: 'Email queue dispatch failed.' }, { status: 500 });
  }
}

export async function GET(req) {
  return handleDispatch(req);
}

export async function POST(req) {
  return handleDispatch(req);
}
