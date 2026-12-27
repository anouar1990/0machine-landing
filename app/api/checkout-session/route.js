import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import {
  CANONICAL_AI_PACKS,
  CANONICAL_SUBSCRIPTION_ITEMS,
  encodeSignedOrderToken,
  getPayPalAccessToken,
  getSupabaseAdminClient,
  resolveGatewayCredentials,
} from '../../lib/payment-vault';
import {
  extractBearerToken,
  resolveCanonicalAiPack,
  resolveCanonicalStripePrice,
  resolveSafeCheckoutOrigin,
} from '../../lib/checkout-security';
import { recordCheckoutAttempt } from '../../lib/email-flows.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const responseHeaders = {
  ...corsHeaders,
  'Cache-Control': 'no-store',
};

// Re-export canonical AI recharge packages for backward compatibility
export const AI_RECHARGE_PACKAGES = CANONICAL_AI_PACKS;

export async function OPTIONS() {
  return NextResponse.json({}, { headers: responseHeaders });
}

export async function POST(req) {
  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const token = extractBearerToken(req);

    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing authentication token.' },
        { status: 401, headers: responseHeaders }
      );
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid or expired authentication token.' },
        { status: 401, headers: responseHeaders }
      );
    }

    const verifiedUserId = authData.user.id;
    const verifiedUserEmail = (authData.user.email || '').toLowerCase().trim();

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400, headers: responseHeaders }
      );
    }

    const {
      provider: requestedProvider = 'stripe',
      priceId,
      packageId,
      type,
      plan = 'pro',
      cycle = 'monthly',
      mode = 'subscription',
      redirectOrigin,
    } = body && typeof body === 'object' ? body : {};

    const provider = ['stripe', 'paypal', 'nowpayments', 'razorpay'].includes(requestedProvider)
      ? requestedProvider
      : 'stripe';

    const isAiRecharge =
      type === 'ai_recharge' ||
      mode === 'payment' ||
      Boolean(packageId && CANONICAL_AI_PACKS[packageId]);

    const appOrigin = resolveSafeCheckoutOrigin(redirectOrigin);
    const apiOrigin = new URL(req.url).origin;

    const { data: fetchedGatewayRow } = await supabaseAdmin
      .from('payment_gateways')
      .select('*')
      .eq('id', provider)
      .maybeSingle();
    const gatewayRow = fetchedGatewayRow || null;

    if (gatewayRow && !gatewayRow.enabled) {
      return NextResponse.json(
        { error: `${gatewayRow.display_name} is currently disabled in Admin Payment Gateways.` },
        { status: 400, headers: responseHeaders }
      );
    }

    const creds = resolveGatewayCredentials(
      gatewayRow || { id: provider, mode: 'live', public_config: {} }
    );

    if (!creds.isConfigured) {
      return NextResponse.json(
        { error: `${provider.toUpperCase()} payment gateway credentials are not configured.` },
        { status: 500, headers: responseHeaders }
      );
    }

    // Resolve canonical item pricing & success/cancel destinations
    let aiPack = null;
    if (isAiRecharge) {
      const packResolution = resolveCanonicalAiPack(packageId, CANONICAL_AI_PACKS);
      if (!packResolution.ok) {
        return NextResponse.json(
          { error: packResolution.error },
          { status: 400, headers: responseHeaders }
        );
      }
      aiPack = packResolution.pack;
    }

    let normalizedPlan = plan === 'starter' ? 'starter' : 'pro';
    let normalizedCycle = cycle === 'annual' ? 'annual' : 'monthly';
    let selectedPriceId = null;

    if (!isAiRecharge && provider === 'stripe') {
      const priceResolution = resolveCanonicalStripePrice({
        plan: normalizedPlan,
        cycle: normalizedCycle,
        requestedPriceId: priceId,
      });
      if (!priceResolution.ok) {
        return NextResponse.json(
          { error: priceResolution.error },
          { status: 400, headers: responseHeaders }
        );
      }
      selectedPriceId = priceResolution.priceId;
      normalizedPlan = priceResolution.plan;
      normalizedCycle = priceResolution.cycle;
    }

    const subItemKey = `${normalizedPlan}_${normalizedCycle}`;
    const subItem = CANONICAL_SUBSCRIPTION_ITEMS[subItemKey];

    const successUrl = isAiRecharge
      ? `${appOrigin}/dashboard?ai_recharge=success&credits=${aiPack.credits}&provider=${provider}`
      : `${appOrigin}/success?plan=${normalizedPlan}&provider=${provider}`;

    const cancelUrl = isAiRecharge
      ? `${appOrigin}/dashboard?ai_recharge=cancelled`
      : `${appOrigin}/paywall`;

    // =====================================================
    // PROVIDER 1: STRIPE (WITH DYNAMIC PAYMENT METHODS)
    // =====================================================
    if (provider === 'stripe') {
      const stripe = new Stripe(creds.secretKey, { apiVersion: '2023-10-16' });

      let existingCustomerId = null;
      const { data: userSettings } = await supabaseAdmin
        .from('user_settings')
        .select('stripe_customer_id')
        .eq('user_id', verifiedUserId)
        .maybeSingle();

      if (userSettings?.stripe_customer_id) {
        existingCustomerId = userSettings.stripe_customer_id;
      }

      if (isAiRecharge) {
        const stripeSuccessUrl = `${appOrigin}/dashboard?ai_recharge=success&credits=${aiPack.credits}&session_id={CHECKOUT_SESSION_ID}`;
        // Omit payment_method_types to enable Stripe Dynamic Payment Methods (Apple Pay, Google Pay, Link, PayPal, etc.)
        const sessionParams = {
          mode: 'payment',
          line_items: [
            {
              price_data: {
                currency: 'usd',
                product_data: {
                  name: aiPack.name,
                  description: aiPack.description,
                },
                unit_amount: aiPack.amountCents,
              },
              quantity: 1,
            },
          ],
          success_url: stripeSuccessUrl,
          cancel_url: cancelUrl,
          client_reference_id: verifiedUserId,
          metadata: {
            type: 'ai_recharge',
            userId: verifiedUserId,
            userEmail: verifiedUserEmail,
            packageId: aiPack.id,
            credits: String(aiPack.credits),
            amountDollars: String(aiPack.amountUsd),
          },
        };

        if (existingCustomerId) {
          sessionParams.customer = existingCustomerId;
        } else if (verifiedUserEmail) {
          sessionParams.customer_email = verifiedUserEmail;
        }

        const session = await stripe.checkout.sessions.create(sessionParams);
        if (verifiedUserEmail) {
          await recordCheckoutAttempt(supabaseAdmin, {
            sessionId: session.id,
            userId: verifiedUserId,
            email: verifiedUserEmail,
            planKey: aiPack.id,
            amountUsd: aiPack.amountUsd,
            checkoutUrl: session.url || '',
          }).catch((e) => console.warn('[CHECKOUT] Abandoned checkout tracking warning:', e?.message || e));
        }
        return NextResponse.json(
          { url: session.url, sessionId: session.id, credits: aiPack.credits, provider: 'stripe' },
          { headers: responseHeaders }
        );
      }

      const stripeSubSuccessUrl = `${appOrigin}/success?session_id={CHECKOUT_SESSION_ID}&plan=${normalizedPlan}`;
      // Omit payment_method_types to enable Stripe Dynamic Payment Methods
      const subSessionParams = {
        mode: 'subscription',
        line_items: [
          {
            price: selectedPriceId,
            quantity: 1,
          },
        ],
        allow_promotion_codes: true,
        success_url: stripeSubSuccessUrl,
        cancel_url: cancelUrl,
        client_reference_id: verifiedUserId,
        metadata: {
          userId: verifiedUserId,
          plan: normalizedPlan,
          cycle: normalizedCycle,
        },
        subscription_data: {
          metadata: {
            userId: verifiedUserId,
            plan: normalizedPlan,
            cycle: normalizedCycle,
          },
        },
      };

      if (existingCustomerId) {
        subSessionParams.customer = existingCustomerId;
      } else if (verifiedUserEmail) {
        subSessionParams.customer_email = verifiedUserEmail;
      }

      const session = await stripe.checkout.sessions.create(subSessionParams);
      if (verifiedUserEmail) {
        await recordCheckoutAttempt(supabaseAdmin, {
          sessionId: session.id,
          userId: verifiedUserId,
          email: verifiedUserEmail,
          planKey: subItem.key,
          amountUsd: subItem.amountUsd,
          checkoutUrl: session.url || '',
        }).catch((e) => console.warn('[CHECKOUT] Abandoned checkout tracking warning:', e?.message || e));
      }
      return NextResponse.json(
        { url: session.url, sessionId: session.id, provider: 'stripe' },
        { headers: responseHeaders }
      );
    }

    const orderToken = encodeSignedOrderToken({
      kind: isAiRecharge ? 'ai' : 'sub',
      userId: verifiedUserId,
      itemKey: isAiRecharge ? aiPack.id : subItem.key,
    });
    const itemTitle = isAiRecharge ? aiPack.name : subItem.title;
    const amountUsd = isAiRecharge ? aiPack.amountUsd : subItem.amountUsd;
    const amountCents = isAiRecharge ? aiPack.amountCents : subItem.amountCents;

    // =====================================================
    // PROVIDER 2: PAYPAL (ORDERS V2 + INSTANT CAPTURE RETURN)
    // =====================================================
    if (provider === 'paypal') {
      const gatewayMode = gatewayRow?.mode || 'live';
      const { accessToken, baseUrl } = await getPayPalAccessToken(creds, gatewayMode);
      const captureReturnUrl = `${apiOrigin}/api/webhooks/paypal/capture?success=${encodeURIComponent(
        successUrl
      )}&cancel=${encodeURIComponent(cancelUrl)}`;

      const orderRes = await fetch(`${baseUrl}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              custom_id: orderToken,
              description: itemTitle,
              amount: {
                currency_code: 'USD',
                value: amountUsd.toFixed(2),
              },
            },
          ],
          application_context: {
            brand_name: '0Machine Workshop OS',
            shipping_preference: 'NO_SHIPPING',
            user_action: 'PAY_NOW',
            return_url: captureReturnUrl,
            cancel_url: cancelUrl,
          },
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.id) {
        throw new Error(
          orderData?.details?.[0]?.description ||
            orderData?.message ||
            'Failed to initialize PayPal checkout order.'
        );
      }

      const approveLink = (orderData.links || []).find(
        (l) => l.rel === 'approve' || l.rel === 'payer-action'
      );
      if (!approveLink?.href) {
        throw new Error('PayPal did not return a buyer approval URL.');
      }

      return NextResponse.json(
        { url: approveLink.href, sessionId: orderData.id, provider: 'paypal' },
        { headers: responseHeaders }
      );
    }

    // =====================================================
    // PROVIDER 3: CRYPTO — NOWPAYMENTS (BTC, USDT, ETH, 300+ COINS)
    // =====================================================
    if (provider === 'nowpayments') {
      const gatewayMode = gatewayRow?.mode || 'live';
      const baseUrl =
        gatewayMode === 'sandbox'
          ? 'https://api-sandbox.nowpayments.io'
          : 'https://api.nowpayments.io';

      const invRes = await fetch(`${baseUrl}/v1/invoice`, {
        method: 'POST',
        headers: {
          'x-api-key': creds.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          price_amount: amountUsd,
          price_currency: 'usd',
          order_id: orderToken,
          order_description: itemTitle,
          ipn_callback_url: `${apiOrigin}/api/webhooks/nowpayments`,
          success_url: successUrl,
          cancel_url: cancelUrl,
        }),
      });

      const invData = await invRes.json();
      if (!invRes.ok || !invData.invoice_url) {
        throw new Error(invData?.message || 'Failed to create NOWPayments crypto invoice.');
      }

      return NextResponse.json(
        { url: invData.invoice_url, sessionId: String(invData.id), provider: 'nowpayments' },
        { headers: responseHeaders }
      );
    }

    // =====================================================
    // PROVIDER 4: RAZORPAY (HOSTED PAYMENT LINKS)
    // =====================================================
    if (provider === 'razorpay') {
      const basic = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountCents,
          currency: 'USD',
          description: itemTitle,
          customer: verifiedUserEmail ? { email: verifiedUserEmail } : undefined,
          notify: { email: Boolean(verifiedUserEmail), sms: false },
          notes: {
            order_token: orderToken,
            user_email: verifiedUserEmail || '',
          },
          callback_url: successUrl,
          callback_method: 'get',
        }),
      });

      const rzpData = await rzpRes.json();
      if (!rzpRes.ok || !rzpData.short_url) {
        throw new Error(
          rzpData?.error?.description || 'Failed to create Razorpay checkout link.'
        );
      }

      return NextResponse.json(
        { url: rzpData.short_url, sessionId: rzpData.id, provider: 'razorpay' },
        { headers: responseHeaders }
      );
    }

    return NextResponse.json(
      { error: `Unsupported payment provider: ${provider}` },
      { status: 400, headers: responseHeaders }
    );
  } catch (err) {
    console.error('[MULTI-GATEWAY CHECKOUT ERROR]:', err);
    return NextResponse.json(
      { error: 'Failed to create checkout session.' },
      { status: 500, headers: responseHeaders }
    );
  }
}
