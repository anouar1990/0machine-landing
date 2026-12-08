import { NextResponse } from 'next/server';
import {
  decodeSignedOrderToken,
  fulfillVerifiedGatewayOrder,
  getPayPalAccessToken,
  getSupabaseAdminClient,
  resolveGatewayCredentials,
} from '../../../lib/payment-vault';

export const runtime = 'nodejs';

export async function POST(req) {
  try {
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

    // Verify truth directly against PayPal Orders v2 API using server OAuth2 credentials
    const { accessToken, baseUrl } = await getPayPalAccessToken(creds, mode);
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
    return NextResponse.json({ error: err.message || 'PayPal webhook error' }, { status: 500 });
  }
}
