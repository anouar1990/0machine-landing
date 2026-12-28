import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../../lib/payment-vault.js';
import { normalizeEmail } from '../../../lib/contacts-csv.js';
import { enrollLeadMagnetContact } from '../../../lib/email-flows.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 6;
const ipHits = new Map();

function getClientIp(req) {
  const fwd = req.headers.get('x-forwarded-for') || '';
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const prev = ipHits.get(ip) || [];
  const recent = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);

  if (ipHits.size > 5000) {
    for (const [k, list] of ipHits.entries()) {
      const alive = list.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (alive.length === 0) ipHits.delete(k);
      else ipHits.set(k, alive);
    }
  }
  return false;
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  // Silent honeypot drop for bots
  if (String(body?.website || '').trim()) {
    return NextResponse.json({ ok: true, deliveredNow: false, vaultUrl: 'https://app.0machine.com' });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a few minutes and try again.' },
      { status: 429 }
    );
  }

  const email = normalizeEmail(body?.email);
  if (!email) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }

  const firstName = String(body?.firstName || '').trim().slice(0, 60);

  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdminClient();
  } catch (err) {
    console.error('[LEAD MAGNET INIT ERROR]:', err?.message || err);
    return NextResponse.json({ error: 'Service temporarily unavailable.' }, { status: 500 });
  }

  try {
    const result = await enrollLeadMagnetContact(supabaseAdmin, {
      email,
      firstName,
      source: 'lead_magnet_popup',
      tag: 'free_100_designs',
      flowId: 'lead_magnet_100_designs',
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error || 'Could not save your email.' }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      alreadyEnrolled: Boolean(result.alreadyEnrolled),
      accountCreated: Boolean(result.accountCreated),
      magicLinkSent: Boolean(result.magicLinkSent),
      deliveredNow: Boolean(result.deliveredNow),
      vaultUrl: 'https://app.0machine.com',
    });
  } catch (err) {
    console.error('[LEAD MAGNET ERROR]:', err?.message || err);
    return NextResponse.json({ error: 'Could not send your free pack right now.' }, { status: 500 });
  }
}
