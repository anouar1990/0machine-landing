import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../../lib/payment-vault.js';
import { escapeHtml, normalizeEmail, verifyUnsubscribeToken } from '../../../lib/email-templates.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function processUnsubscribe(emailRaw, tokenRaw) {
  const email = normalizeEmail(emailRaw);
  if (!email || !verifyUnsubscribeToken(email, tokenRaw)) {
    return { ok: false, status: 400, error: 'Invalid or expired unsubscribe link.' };
  }

  const supabaseAdmin = getSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  await supabaseAdmin
    .from('email_contacts')
    .upsert(
      {
        email,
        status: 'unsubscribed',
        unsubscribed_at: nowIso,
        source: 'unsubscribe_link',
        updated_at: nowIso,
      },
      { onConflict: 'email' }
    );

  await supabaseAdmin
    .from('email_send_queue')
    .update({ status: 'cancelled', last_error: 'Unsubscribed by recipient' })
    .eq('to_email', email)
    .eq('status', 'pending');

  return { ok: true, email };
}

function renderHtmlPage({ title, heading, message, ok }) {
  const accent = ok ? '#B1FA63' : '#EF4444';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:40px 16px;background:#0B0B0D;color:#FAFAFA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;box-sizing:border-box;">
  <div style="max-width:460px;width:100%;background:#111113;border:1px solid rgba(255,255,255,0.1);border-radius:16px;padding:32px;text-align:center;">
    <div style="font-size:20px;font-weight:900;letter-spacing:1px;margin-bottom:20px;">
      <span style="color:#FE7733;">0</span>MACHINE
    </div>
    <div style="display:inline-block;padding:4px 12px;border-radius:999px;border:1px solid ${accent};color:${accent};font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:14px;">
      ${ok ? 'Preferences Updated' : 'Link Error'}
    </div>
    <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;">${escapeHtml(heading)}</h1>
    <p style="margin:0 0 24px;font-size:14px;color:#A1A1AA;line-height:1.6;">${escapeHtml(message)}</p>
    <a href="https://www.0machine.com" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#FE7733;color:#111113;font-weight:700;font-size:13px;text-decoration:none;">Back to 0Machine</a>
  </div>
</body>
</html>`;
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const email = searchParams.get('email') || '';
    const token = searchParams.get('token') || '';
    const result = await processUnsubscribe(email, token);

    if (!result.ok) {
      return new NextResponse(
        renderHtmlPage({
          title: 'Unsubscribe Error — 0Machine',
          heading: 'Could not verify unsubscribe link',
          message: 'Please use the latest unsubscribe link from your email or contact 0machine@cooldelo.com.',
          ok: false,
        }),
        { status: result.status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }

    return new NextResponse(
      renderHtmlPage({
        title: 'Unsubscribed — 0Machine',
        heading: 'You are unsubscribed',
        message: `${result.email} has been removed from 0Machine marketing & offer emails. Transactional account receipts will still be delivered when needed.`,
        ok: true,
      }),
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  } catch (err) {
    console.error('[EMAIL UNSUBSCRIBE GET ERROR]:', err?.message || err);
    return new NextResponse(
      renderHtmlPage({
        title: 'Error — 0Machine',
        heading: 'Something went wrong',
        message: 'Please try again later or email 0machine@cooldelo.com.',
        ok: false,
      }),
      { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

export async function POST(req) {
  try {
    const { searchParams } = new URL(req.url);
    let email = searchParams.get('email') || '';
    let token = searchParams.get('token') || '';

    if (!email || !token) {
      const contentType = req.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const body = await req.json().catch(() => ({}));
        email = email || body.email || '';
        token = token || body.token || '';
      }
    }

    const result = await processUnsubscribe(email, token);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, unsubscribed: result.email });
  } catch (err) {
    console.error('[EMAIL UNSUBSCRIBE POST ERROR]:', err?.message || err);
    return NextResponse.json({ error: 'Unsubscribe failed.' }, { status: 500 });
  }
}
