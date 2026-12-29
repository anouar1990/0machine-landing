import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../../../lib/payment-vault.js';
import { sanitizeCtaUrl } from '../../../../lib/email-templates.js';
import { verifyTrackingToken } from '../../../../lib/email-tracking.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const queueId = String(searchParams.get('q') || '').trim();
  const rawUrl = String(searchParams.get('u') || '').trim();
  const token = String(searchParams.get('t') || '').trim();

  const safeUrl = sanitizeCtaUrl(rawUrl, '');
  if (!queueId || !safeUrl || !verifyTrackingToken(queueId, token, safeUrl)) {
    return NextResponse.json({ error: 'Invalid tracking link.' }, { status: 400 });
  }

  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const { data: row } = await supabaseAdmin
      .from('email_send_queue')
      .select('id, payload')
      .eq('id', queueId)
      .maybeSingle();

    if (row) {
      const nowIso = new Date().toISOString();
      const payload = row.payload && typeof row.payload === 'object' ? row.payload : {};
      const prev = payload.tracking && typeof payload.tracking === 'object' ? payload.tracking : {};
      const nextPayload = {
        ...payload,
        tracking: {
          ...prev,
          openedAt: prev.openedAt || nowIso,
          lastOpenedAt: prev.lastOpenedAt || nowIso,
          openCount: Math.max(1, Number(prev.openCount || 0)),
          clickedAt: prev.clickedAt || nowIso,
          lastClickedAt: nowIso,
          clickCount: Number(prev.clickCount || 0) + 1,
          lastClickedUrl: safeUrl.slice(0, 300),
        },
      };
      await supabaseAdmin
        .from('email_send_queue')
        .update({ payload: nextPayload })
        .eq('id', queueId);
    }
  } catch (err) {
    console.warn('[EMAIL TRACK CLICK WARNING]:', err?.message || err);
  }

  return NextResponse.redirect(safeUrl, {
    status: 302,
    headers: { 'Cache-Control': 'no-store' },
  });
}
