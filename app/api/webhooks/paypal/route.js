import { NextResponse } from 'next/server';
import {
  decodeSignedOrderToken,
  fulfillVerifiedGatewayOrder,
  getPayPalAccessToken,
  getSupabaseAdminClient,
  resolveGatewayCredentials,
} from '../../../lib/payment-vault';

export const runtime = 'nodejs';

// Bounded sliding-window guard against unauthenticated PayPal Order GET amplification
const paypalWebhookRateMap = new Map();
const PAYPAL_RATE_WINDOW_MS = 60 * 1000;
const PAYPAL_MAX_REQ_PER_IP = 40;

function checkPayPalWebhookRate(ip) {
  const now = Date.now();
  if (paypalWebhookRateMap.size > 1000) {
    for (const [k, v] of paypalWebhookRateMap.entries()) {
      if (now > v.resetAt) paypalWebhookRateMap.delete(k);
    }
  }
  const existing = paypalWebhookRateMap.get(ip);
  if (!existing || now > existing.resetAt) {
    paypalWebhookRateMap.set(ip, { count: 1, resetAt: now + PAYPAL_RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= PAYPAL_MAX_REQ_PER_IP) return false;
  existing.count += 1;
  return true;
}

export async function POST(req) {
  try {
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!checkPayPalWebhookRate(clientIp)) {
      return NextResponse.json({ error: 'Too many webhook requests' }, { status: 429 });
    }

    // Require standard PayPal transmission headers before making outbound PayPal REST calls
    const transmissionId = req.headers.get('paypal-transmission-id') || '';
    const transmissionSig = req.headers.get('paypal-transmission-sig') || '';
    const transmissionTime = req.headers.get('paypal-transmission-time') || '';
    if (!transmissionId || !transmissionSig || !transmissionTime) {
      return NextResponse.json(
        { error: 'Missing required PayPal transmission signature headers' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const eventType = body?.event_type || '';

    // Resolve PayPal Order ID from either Order or Capture webhook events
    const orderId =
      body?.resource?.supplementary_data?.related_ids?.order_id ||
      (eventType.startsWith('CHECKOUT.ORDER.') ? body?.resource?.id : null);

    if (!orderId || !/^[A-Z0-9]{10,32}$/i.test(orderId)) {
      return NextResponse.json({ received: true, ignored: true });
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const { data: gatewayRow } = await supabaseAdmin
      .from('payment_gateways')
      .select('*')
      .eq('id', 'paypal')
      .maybeSingle();

    const mode = gatewayRow?.mode || 'live';
    const creds = resolveGatewayCredentials(
      gatewayRow || { id: 'paypal', mode, public_config: {} }
    );
    if (!creds.isConfigured) {
      return NextResponse.json({ error: 'PayPal credentials not configured' }, { status: 500 });
    }

    const { accessToken, baseUrl } = await getPayPalAccessToken(creds, mode);

    // In production, fail closed when PAYPAL_WEBHOOK_ID is missing instead of skipping signature verification
    if (!creds.webhookId && process.env.NODE_ENV === 'production') {
      console.error('[PAYPAL WEBHOOK] PAYPAL_WEBHOOK_ID is not configured in production.');
      return NextResponse.json(
        { error: 'PayPal webhook verification is unconfigured' },
        { status: 503 }
      );
    }

    // Cryptographically verify transmission signature via PayPal API
    if (creds.webhookId) {
      const verifyRes = await fetch(`${baseUrl}/v1/notifications/verify-webhook-signature`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          auth_algo: req.headers.get('paypal-auth-algo') || '',
          cert_url: req.headers.get('paypal-cert-url') || '',
          transmission_id: transmissionId,
          transmission_sig: transmissionSig,
          transmission_time: transmissionTime,
          webhook_id: creds.webhookId,
          webhook_event: body,
        }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok || verifyData?.verification_status !== 'SUCCESS') {
        console.warn('[PAYPAL WEBHOOK] Signature verification rejected:', verifyData);
        return NextResponse.json({ error: 'Invalid PayPal webhook signature' }, { status: 401 });
      }
    }

    // Verify order truth directly against PayPal Orders v2 API using server OAuth2 credentials
    const orderRes = await fetch(`${baseUrl}/v2/checkout/orders/${orderId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const orderData = await orderRes.json();

    if (!orderRes.ok || orderData?.status !== 'COMPLETED') {
      return NextResponse.json({ received: true, status: orderData?.status || 'pending' });
    }

    const unit = orderData.purchase_units?.[0];
    const capture = unit?.payments?.captures?.[0];
    const customId = capture?.custom_id || unit?.custom_id || '';
    const paidUsd = Number(capture?.amount?.value || unit?.amount?.value || 0);
    const payerEmail = orderData.payer?.email_address || '';

    const parsedOrder = decodeSignedOrderToken(customId);
    if (!parsedOrder) {
      return NextResponse.json({ error: 'Invalid signed order token' }, { status: 400 });
    }

    const result = await fulfillVerifiedGatewayOrder({
      supabaseAdmin,
      provider: 'paypal',
      eventId: orderId,
      eventType,
      parsedOrder,
      paidAmountUsd: paidUsd,
      customerEmail: payerEmail,
    });

    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error('[PAYPAL WEBHOOK ERROR]:', err);
    return NextResponse.json({ error: 'PayPal webhook error' }, { status: 500 });
  }
}
