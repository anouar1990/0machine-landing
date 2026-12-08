import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  decodeSignedOrderToken,
  fulfillVerifiedGatewayOrder,
  getSupabaseAdminClient,
  resolveGatewayCredentials,
} from '../../../lib/payment-vault';

export const runtime = 'nodejs';

function sortObjectKeys(obj) {
  if (Array.isArray(obj)) {
    return obj.map(sortObjectKeys);
  }
  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortObjectKeys(obj[key]);
        return acc;
      }, {});
  }
  return obj;
}

export async function POST(req) {
  try {
    const sigHeader = req.headers.get('x-nowpayments-sig') || '';
    if (!sigHeader) {
      return NextResponse.json({ error: 'Missing x-nowpayments-sig header' }, { status: 401 });
    }

    const body = await req.json();
    const supabaseAdmin = getSupabaseAdminClient();
    const { data: gatewayRow } = await supabaseAdmin
      .from('payment_gateways')
      .select('*')
      .eq('id', 'nowpayments')
      .maybeSingle();

    const creds = resolveGatewayCredentials(
      gatewayRow || { id: 'nowpayments', mode: 'live', public_config: {} }
    );

    if (!creds.ipnSecret) {
      console.error('[NOWPAYMENTS WEBHOOK] IPN Secret is not configured.');
      return NextResponse.json({ error: 'NOWPayments IPN secret unconfigured' }, { status: 500 });
    }

    // Official NOWPayments HMAC-SHA512 verification over key-sorted JSON
    const sortedPayload = JSON.stringify(sortObjectKeys(body));
    const expectedSig = crypto
      .createHmac('sha512', creds.ipnSecret)
      .update(sortedPayload)
      .digest('hex');

    if (
      sigHeader.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sigHeader), Buffer.from(expectedSig))
    ) {
      console.warn('[NOWPAYMENTS WEBHOOK] Invalid HMAC-SHA512 IPN signature.');
      return NextResponse.json({ error: 'Invalid IPN signature' }, { status: 401 });
    }

    const status = String(body.payment_status || '').toLowerCase();
    if (status !== 'finished' && status !== 'confirmed') {
      return NextResponse.json({ received: true, status });
    }

    const parsedOrder = decodeSignedOrderToken(body.order_id);
    if (!parsedOrder) {
      return NextResponse.json({ error: 'Invalid signed order_id token' }, { status: 400 });
    }

    const eventId = String(body.payment_id || body.invoice_id || body.order_id);
    const paidUsd = Number(body.price_amount || parsedOrder.expectedUsd);

    const result = await fulfillVerifiedGatewayOrder({
      supabaseAdmin,
      provider: 'nowpayments',
      eventId,
      eventType: `ipn_${status}`,
      parsedOrder,
      paidAmountUsd: paidUsd,
    });

    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error('[NOWPAYMENTS WEBHOOK ERROR]:', err);
    return NextResponse.json(
      { error: err.message || 'NOWPayments IPN processing failed' },
      { status: 500 }
    );
  }
}
