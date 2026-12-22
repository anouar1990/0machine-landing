import { NextResponse } from 'next/server';
import {
  PRO_STRIPE_PRICE_IDS,
  STARTER_STRIPE_PRICE_IDS,
  getSupabaseAdminClient,
  resolveAuthUserIdByEmail,
  resolveStripeClientAndCredentials,
  sendSubscriptionReceiptOnce,
} from '../../lib/payment-vault';
import { sendMetaCapiPurchase } from '../../lib/meta-capi.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STRIPE_SESSION_ID_REGEX = /^cs_(?:test|live)_[A-Za-z0-9_]+$/;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const sessionId = (searchParams.get('session_id') || '').trim();
  const purpose = (searchParams.get('purpose') || '').trim();

  if (!sessionId || !STRIPE_SESSION_ID_REGEX.test(sessionId)) {
    return NextResponse.json(
      { error: 'Valid Stripe session_id parameter is required.' },
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const { stripe } = await resolveStripeClientAndCredentials(supabaseAdmin);

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['subscription', 'customer'],
    });

    const isPaid =
      session.payment_status === 'paid' || session.payment_status === 'no_payment_required';
    const currency = String(session.currency || 'usd').toUpperCase();

    // Security Guard (P0-2): Strictly block one-time AI credit recharge or non-subscription sessions
    // from EVER writing to `user_settings` or returning `isPro: true`.
    if (session.mode !== 'subscription' || session.metadata?.type === 'ai_recharge') {
      if (
        purpose === 'conversion' &&
        session.mode === 'payment' &&
        session.metadata?.type === 'ai_recharge'
      ) {
        const verifiedAiAmount =
          isPaid && typeof session.amount_total === 'number'
            ? Number((session.amount_total / 100).toFixed(2))
            : isPaid
            ? Number(session.metadata?.amountDollars) || 10
            : 0;

        return NextResponse.json(
          {
            isPro: false,
            isAiRecharge: true,
            paid: isPaid && verifiedAiAmount > 0,
            status: session.payment_status,
            amountUsd: verifiedAiAmount,
            currency,
            credits: Number(session.metadata?.credits) || 100,
            packageId: session.metadata?.packageId || 'pack_100',
            transactionId: String(session.payment_intent || session.id),
          },
          { status: 200, headers: corsHeaders }
        );
      }

      return NextResponse.json(
        {
          isPro: false,
          mode: session.mode,
          error: 'Checkout session is not a subscription purchase.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!isPaid) {
      return NextResponse.json(
        {
          isPro: false,
          paid: false,
          status: session.payment_status,
          message: 'Payment not yet confirmed by Stripe.',
        },
        { headers: corsHeaders }
      );
    }

    // Retrieve live Stripe subscription object to prevent replaying canceled/expired historical sessions
    let subscriptionObj =
      session.subscription && typeof session.subscription === 'object'
        ? session.subscription
        : null;
    const subscriptionId =
      typeof session.subscription === 'object' ? session.subscription?.id : session.subscription;

    if (!subscriptionObj && subscriptionId) {
      subscriptionObj = await stripe.subscriptions.retrieve(subscriptionId);
    }

    if (!subscriptionObj) {
      return NextResponse.json(
        {
          isPro: false,
          paid: false,
          status: 'missing_subscription',
          message: 'Subscription record is still initializing.',
        },
        { status: 202, headers: corsHeaders }
      );
    }

    const liveSubStatus = subscriptionObj.status;
    const isEntitledNow = liveSubStatus === 'active' || liveSubStatus === 'trialing';
    const periodEndUnixMs = subscriptionObj.current_period_end
      ? subscriptionObj.current_period_end * 1000
      : 0;

    if (!isEntitledNow || (periodEndUnixMs > 0 && periodEndUnixMs <= Date.now())) {
      return NextResponse.json(
        {
          isPro: false,
          paid: false,
          status: liveSubStatus,
          message: `Subscription is currently ${liveSubStatus}.`,
        },
        { headers: corsHeaders }
      );
    }

    const priceObj = subscriptionObj.items?.data?.[0]?.price || null;
    const priceId = priceObj?.id || null;
    let resolvedPlan = session.metadata?.plan === 'starter' ? 'starter' : 'pro';
    if (priceId) {
      if (PRO_STRIPE_PRICE_IDS.has(priceId)) resolvedPlan = 'pro';
      else if (STARTER_STRIPE_PRICE_IDS.has(priceId)) resolvedPlan = 'starter';
    }

    const cycle =
      priceObj?.recurring?.interval === 'year'
        ? 'annual'
        : priceObj?.recurring?.interval === 'month'
        ? 'monthly'
        : session.metadata?.cycle === 'annual'
        ? 'annual'
        : 'monthly';

    const canonicalUsd =
      cycle === 'annual'
        ? resolvedPlan === 'starter'
          ? 79
          : 149
        : resolvedPlan === 'starter'
        ? 9
        : 19;

    const verifiedAmountUsd =
      typeof session.amount_total === 'number'
        ? Number((session.amount_total / 100).toFixed(2))
        : liveSubStatus === 'trialing'
        ? 0
        : canonicalUsd;

    const currentPeriodEnd = periodEndUnixMs
      ? new Date(periodEndUnixMs).toISOString()
      : new Date(Date.now() + (cycle === 'annual' ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString();

    const customerId =
      typeof session.customer === 'object' ? session.customer?.id : session.customer;
    const customerEmail =
      session.customer_details?.email ||
      session.customer_email ||
      (typeof session.customer === 'object' ? session.customer?.email : '') ||
      '';

    let userId = session.metadata?.userId || session.client_reference_id || '';
    if (!userId && customerEmail) {
      userId = (await resolveAuthUserIdByEmail(supabaseAdmin, customerEmail)) || '';
    }

    if (userId) {
      const { error: upsertErr } = await supabaseAdmin
        .from('user_settings')
        .upsert(
          {
            user_id: userId,
            plan: resolvedPlan,
            billing_cycle: cycle,
            subscription_status: liveSubStatus,
            subscription_price_id: priceId,
            stripe_customer_id: customerId || null,
            stripe_subscription_id: subscriptionObj.id || null,
            current_period_end: currentPeriodEnd,
            cancel_at_period_end: Boolean(subscriptionObj.cancel_at_period_end),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );

      if (upsertErr) {
        console.error('[VERIFY SESSION DB ERROR]:', upsertErr);
        return NextResponse.json(
          { error: 'Failed to synchronize subscription state.' },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    // Atomically deduplicated receipt email (shared key with Stripe webhook)
    if (customerEmail) {
      const receiptKey = `stripe_sub_${session.invoice || subscriptionObj.id || session.id}`;
      sendSubscriptionReceiptOnce(supabaseAdmin, receiptKey, {
        userEmail: customerEmail,
        planName: resolvedPlan === 'starter' ? '0machine Starter' : '0machine Pro Workshop',
        billingCycle: cycle,
        amountPaid: `$${verifiedAmountUsd.toFixed(2)}`,
        nextBillingDate: currentPeriodEnd,
        invoiceId: session.invoice || session.id,
      }).catch((err) => console.warn('[VERIFY SESSION EMAIL WARNING]:', err.message));
    }

    const transactionId = String(session.invoice || session.id);

    if (verifiedAmountUsd > 0) {
      sendMetaCapiPurchase({
        eventId: `purchase_${transactionId}`,
        email: customerEmail,
        userId: userId || undefined,
        value: verifiedAmountUsd,
        currency,
        contentName: `${resolvedPlan}_${cycle}`,
        orderId: transactionId,
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        isPro: true,
        paid: verifiedAmountUsd > 0,
        isTrial: liveSubStatus === 'trialing' && verifiedAmountUsd === 0,
        status: liveSubStatus,
        plan: resolvedPlan,
        cycle,
        amountUsd: verifiedAmountUsd,
        currency,
        transactionId,
        message: 'Subscription activated successfully!',
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    console.error('[VERIFY SESSION ERROR]:', err);
    return NextResponse.json(
      { error: 'Failed to verify checkout session' },
      { status: 500, headers: corsHeaders }
    );
  }
}
