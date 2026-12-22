import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  decodeSignedOrderToken,
  fulfillVerifiedGatewayOrder,
  getSupabaseAdminClient,
  resolveGatewayCredentials,
} from '../../../lib/payment-vault';

export const runtime = 'nodejs';

export async function POST(req) {
  try {
    const sigHeader = req.headers.get('x-razorpay-signature') || '';
    if (!sigHeader) {
      return NextResponse.json({ error: 'Missing x-razorpay-signature header' }, { status: 401 });
    }

    const rawBody = await req.text();
    const supabaseAdmin = getSupabaseAdminClient();
    const { data: gatewayRow } = await supabaseAdmin
      .from('payment_gateways')
      .select('*')
      .eq('id', 'razorpay')
      .maybeSingle();

    const creds = resolveGatewayCredentials(
      gatewayRow || { id: 'razorpay', mode: 'live', public_config: {} }
    );

    if (!creds.webhookSecret) {
      console.error('[RAZORPAY WEBHOOK] Webhook secret is not configured.');
      return NextResponse.json({ error: 'Razorpay webhook secret unconfigured' }, { status: 500 });
    }

    const expectedSig = crypto
      .createHmac('sha256', creds.webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (
      sigHeader.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sigHeader), Buffer.from(expectedSig))
    ) {
      console.warn('[RAZORPAY WEBHOOK] Invalid HMAC-SHA256 signature.');
      return NextResponse.json({ error: 'Invalid Razorpay signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const eventType = payload?.event || '';

    if (eventType !== 'payment_link.paid' && eventType !== 'payment.captured') {
      return NextResponse.json({ received: true, ignored: eventType });
    }

    const linkEntity = payload?.payload?.payment_link?.entity;
    const paymentEntity = payload?.payload?.payment?.entity;

    const notes = linkEntity?.notes || paymentEntity?.notes || {};
    const orderToken = notes.order_token || '';
    const customerEmail = notes.user_email || paymentEntity?.email || '';
    const currency = String(paymentEntity?.currency || linkEntity?.currency || '').toUpperCase();
    const amountCents = Number(paymentEntity?.amount || linkEntity?.amount_paid || 0);
    const eventId = String(paymentEntity?.id || linkEntity?.id || '');

    if (currency !== 'USD') {
      console.warn('[RAZORPAY WEBHOOK] Rejected non-USD payment currency:', currency || 'missing');
      return NextResponse.json({ error: 'Unsupported payment currency' }, { status: 400 });
    }

    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      console.warn('[RAZORPAY WEBHOOK] Rejected missing or non-positive payment amount:', amountCents);
      return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 });
    }

    const parsedOrder = decodeSignedOrderToken(orderToken);
    if (!parsedOrder || !eventId) {
      return NextResponse.json({ error: 'Invalid signed order_token' }, { status: 400 });
    }

    const result = await fulfillVerifiedGatewayOrder({
      supabaseAdmin,
      provider: 'razorpay',
      eventId,
      eventType,
      parsedOrder,
      paidAmountUsd: amountCents / 100,
      customerEmail,
    });

    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error('[RAZORPAY WEBHOOK ERROR]:', err);
    return NextResponse.json(
      { error: 'Razorpay webhook processing failed' },
      { status: 500 }
    );
  }
}
