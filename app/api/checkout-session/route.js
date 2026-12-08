import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import {
  CANONICAL_AI_PACKS,
  CANONICAL_SUBSCRIPTION_ITEMS,
  DEFAULT_SUPABASE_URL,
  encodeSignedOrderToken,
  getPayPalAccessToken,
  resolveGatewayCredentials,
} from '../../lib/payment-vault';

export const runtime = 'nodejs';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
const defaultKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtmeWRzdXVlbGF4YWZmbnRkanhoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI1NDM1NDQsImV4cCI6MjA4ODExOTU0NH0._hb_RTEmoUevs3fjlv3IaZksZo7Ho3AdIdprYA1OaGQ';
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || defaultKey;
const supabaseAdmin = createClient(supabaseUrl, supabaseKey);

// Verified Stripe Subscription Price IDs
const STRIPE_PRICES = {
  PRO_MONTHLY: process.env.STRIPE_PRO_MONTHLY_PRICE_ID || 'price_1TuaQPGNkz6GTxuMEEjO6kny', // $19/mo
  PRO_ANNUAL: process.env.STRIPE_PRO_ANNUAL_PRICE_ID || 'price_1U0sHkGNkz6GTxuMW2LnYzpW', // $149/yr
  STARTER_MONTHLY: 'price_1TAtn4GNkz6GTxuMwTn9DjU3', // $9/mo
  STARTER_ANNUAL: 'price_1U0sHpGNkz6GTxuMMsaB6NUp', // $79/yr
};

// Re-export canonical AI recharge packages for backward compatibility
export const AI_RECHARGE_PACKAGES = CANONICAL_AI_PACKS;

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(req) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const {
      provider: requestedProvider = 'stripe',
      priceId,
      packageId,
      type,
      userId,
      userEmail,
      plan = 'pro',
      cycle = 'monthly',
      mode = 'subscription',
      redirectOrigin,
    } = body;

    const provider = ['stripe', 'paypal', 'nowpayments', 'razorpay'].includes(requestedProvider)
      ? requestedProvider
      : 'stripe';

    const isAiRecharge =
      type === 'ai_recharge' ||
      mode === 'payment' ||
      Boolean(packageId && CANONICAL_AI_PACKS[packageId]);

    const appOrigin = redirectOrigin || process.env.NEXT_PUBLIC_APP_URL || 'https://app.0machine.com';
    const apiOrigin = new URL(req.url).origin;

    // Fetch gateway configuration from public.payment_gateways if service_role is available
    let gatewayRow = null;
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { data } = await supabaseAdmin
        .from('payment_gateways')
        .select('*')
        .eq('id', provider)
        .maybeSingle();
      gatewayRow = data || null;
    }

    if (gatewayRow && !gatewayRow.enabled) {
      return NextResponse.json(
        { error: `${gatewayRow.display_name} is currently disabled in Admin Payment Gateways.` },
        { status: 400, headers: corsHeaders }
      );
    }

    const creds = resolveGatewayCredentials(
      gatewayRow || { id: provider, mode: 'live', public_config: {} }
    );

    if (!creds.isConfigured) {
      return NextResponse.json(
        { error: `${provider.toUpperCase()} payment gateway credentials are not configured.` },
        { status: 500, headers: corsHeaders }
      );
    }

    // Resolve canonical item pricing & success/cancel destinations
    const resolvedPackKey =
      packageId && CANONICAL_AI_PACKS[packageId] ? packageId : 'pack_100';
    const aiPack = CANONICAL_AI_PACKS[resolvedPackKey];

    const normalizedPlan = plan === 'starter' ? 'starter' : 'pro';
    const normalizedCycle = cycle === 'annual' ? 'annual' : 'monthly';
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
      if (userId) {
        const { data: userSettings } = await supabaseAdmin
          .from('user_settings')
          .select('stripe_customer_id')
          .eq('user_id', userId)
          .maybeSingle();

        if (userSettings?.stripe_customer_id) {
          existingCustomerId = userSettings.stripe_customer_id;
        }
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
          client_reference_id: userId || undefined,
          metadata: {
            type: 'ai_recharge',
            userId: userId || '',
            userEmail: userEmail || '',
            packageId: aiPack.id,
            credits: String(aiPack.credits),
            amountDollars: String(aiPack.amountUsd),
          },
        };

        if (existingCustomerId) {
          sessionParams.customer = existingCustomerId;
        } else if (userEmail) {
          sessionParams.customer_email = userEmail.toLowerCase().trim();
        }

        const session = await stripe.checkout.sessions.create(sessionParams);
        return NextResponse.json(
          { url: session.url, sessionId: session.id, credits: aiPack.credits, provider: 'stripe' },
          { headers: corsHeaders }
        );
      }

      let selectedPriceId = priceId;
      if (!selectedPriceId) {
        if (normalizedPlan === 'pro') {
          selectedPriceId =
            normalizedCycle === 'annual' ? STRIPE_PRICES.PRO_ANNUAL : STRIPE_PRICES.PRO_MONTHLY;
        } else {
          selectedPriceId =
            normalizedCycle === 'annual'
              ? STRIPE_PRICES.STARTER_ANNUAL
              : STRIPE_PRICES.STARTER_MONTHLY;
        }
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
        client_reference_id: userId || undefined,
        metadata: {
          userId: userId || '',
          plan: normalizedPlan,
          cycle: normalizedCycle,
        },
        subscription_data: {
          metadata: {
            userId: userId || '',
            plan: normalizedPlan,
            cycle: normalizedCycle,
          },
        },
      };

      if (existingCustomerId) {
        subSessionParams.customer = existingCustomerId;
      } else if (userEmail) {
        subSessionParams.customer_email = userEmail.toLowerCase().trim();
      }

      const session = await stripe.checkout.sessions.create(subSessionParams);
      return NextResponse.json(
        { url: session.url, sessionId: session.id, provider: 'stripe' },
        { headers: corsHeaders }
      );
    }

    // Require userId for non-Stripe Pass / AI Credit fulfillment
    if (!userId) {
      return NextResponse.json(
        { error: 'Please sign in to your 0Machine account before checking out.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const orderToken = encodeSignedOrderToken({
      kind: isAiRecharge ? 'ai' : 'sub',
      userId,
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
        { headers: corsHeaders }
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
        { headers: corsHeaders }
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
          customer: userEmail ? { email: userEmail } : undefined,
          notify: { email: Boolean(userEmail), sms: false },
          notes: {
            order_token: orderToken,
            user_email: userEmail || '',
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
        { headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { error: `Unsupported payment provider: ${provider}` },
      { status: 400, headers: corsHeaders }
    );
  } catch (err) {
    console.error('[MULTI-GATEWAY CHECKOUT ERROR]:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to create checkout session.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
