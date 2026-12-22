import { NextResponse } from 'next/server';
import {
  decodeSignedOrderToken,
  fulfillVerifiedGatewayOrder,
  getPayPalAccessToken,
  getSupabaseAdminClient,
  resolveGatewayCredentials,
} from '../../../../lib/payment-vault';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_REDIRECT_HOSTS = new Set([
  '0machine.com',
  'www.0machine.com',
  'app.0machine.com',
  'planner.0machine.ai',
]);

const DEV_REDIRECT_HOSTS = new Set(['localhost', '127.0.0.1']);

function sanitizeRedirectUrl(rawUrl, fallback) {
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl);
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd) {
      if (parsed.protocol === 'https:' && ALLOWED_REDIRECT_HOSTS.has(parsed.hostname)) {
        return parsed.toString();
      }
      return fallback;
    }
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (ALLOWED_REDIRECT_HOSTS.has(parsed.hostname) || DEV_REDIRECT_HOSTS.has(parsed.hostname))
    ) {
      return parsed.toString();
    }
  } catch {
    // ignore malformed URL
  }
  return fallback;
}

export async function GET(req) {
  const url = new URL(req.url);
  const orderId = url.searchParams.get('token');
  const safeSuccess = sanitizeRedirectUrl(
    url.searchParams.get('success'),
    'https://app.0machine.com/success?provider=paypal'
  );
  const safeCancel = sanitizeRedirectUrl(
    url.searchParams.get('cancel'),
    'https://app.0machine.com/paywall'
  );

  if (!orderId || !/^[A-Z0-9]{10,32}$/i.test(orderId)) {
    return NextResponse.redirect(safeCancel);
  }

  try {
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

    const { accessToken, baseUrl } = await getPayPalAccessToken(creds, mode);

    // Attempt capture (or fetch order details if already captured)
    let orderData;
    const capRes = await fetch(`${baseUrl}/v2/checkout/orders/${orderId}/capture`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (capRes.ok) {
      orderData = await capRes.json();
    } else {
      const getRes = await fetch(`${baseUrl}/v2/checkout/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      orderData = await getRes.json();
    }

    if (orderData?.status !== 'COMPLETED') {
      console.warn('[PAYPAL CAPTURE] Order not completed:', orderData?.status);
      return NextResponse.redirect(safeCancel);
    }

    const unit = orderData.purchase_units?.[0];
    const capture = unit?.payments?.captures?.[0];
    const customId = capture?.custom_id || unit?.custom_id || '';
    const paidUsd = Number(capture?.amount?.value || unit?.amount?.value || 0);
    const payerEmail = orderData.payer?.email_address || '';

    const parsedOrder = decodeSignedOrderToken(customId);
    if (!parsedOrder) {
      console.error('[PAYPAL CAPTURE] Invalid signed custom_id token on order:', orderId);
      return NextResponse.redirect(safeCancel);
    }

    await fulfillVerifiedGatewayOrder({
      supabaseAdmin,
      provider: 'paypal',
      eventId: orderId,
      eventType: 'CHECKOUT.ORDER.CAPTURED',
      parsedOrder,
      paidAmountUsd: paidUsd,
      customerEmail: payerEmail,
    });

    return NextResponse.redirect(safeSuccess);
  } catch (err) {
    console.error('[PAYPAL CAPTURE ERROR]:', err);
    return NextResponse.redirect(safeCancel);
  }
}
