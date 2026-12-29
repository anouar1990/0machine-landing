import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../../../lib/payment-vault.js';
import {
  TRANSPARENT_GIF_BUFFER,
  verifyTrackingToken,
} from '../../../../lib/email-tracking.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function gifResponse() {
  return new NextResponse(TRANSPARENT_GIF_BUFFER, {
    status: 200,
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const queueId = String(searchParams.get('q') || '').trim();
    const token = String(searchParams.get('t') || '').trim();

    if (!queueId || !verifyTrackingToken(queueId, token, '')) {
      return gifResponse();
    }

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
          lastOpenedAt: nowIso,
          openCount: Number(prev.openCount || 0) + 1,
        },
      };
      await supabaseAdmin
        .from('email_send_queue')
        .update({ payload: nextPayload })
        .eq('id', queueId);
    }
  } catch (err) {
    console.warn('[EMAIL TRACK OPEN WARNING]:', err?.message || err);
  }

  return gifResponse();
}
