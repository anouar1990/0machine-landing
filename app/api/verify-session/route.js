import { NextResponse } from 'next/server';
import {
  PRO_STRIPE_PRICE_IDS,
  STARTER_STRIPE_PRICE_IDS,
  getSupabaseAdminClient,
  resolveAuthUserIdByEmail,
  resolveStripeClientAndCredentials,
  sendSubscriptionReceiptOnce,
} from '../../lib/payment-vault';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STRIPE_SESSION_ID_REGEX = /^cs_(?:test|live)_[A-Za-z0-9]+$/;

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const sessionId = (searchParams.get('session_id') || '').trim();

  if (!sessionId || !STRIPE_SESSION_ID_REGEX.test(sessionId)) {
    return NextResponse.json({ error: 'Valid Stripe session_id parameter is required.' }, { status: 400 });
  }

  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const { stripe } = await resolveStripeClientAndCredentials(supabaseAdmin);

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['subscription', 'customer'],
    });

    // Security Guard (P0-2): Strictly block one-time AI credit recharge or non-subscription sessions
    // from ever being used to self-upgrade a user's subscription plan.
    if (session.mode !== 'subscription' || session.metadata?.type === 'ai_recharge') {
      return NextResponse.json(
        {
          isPro: false,
          mode: session.mode,
          error: 'Checkout session is not a subscription purchase.',
        },
        { status: 400 }
      );
    }

    const isPaid =
      session.payment_status === 'paid' || session.payment_status === 'no_payment_required';

    if (!isPaid) {
      return NextResponse.json({
        isPro: false,
        status: session.payment_status,
        message: 'Payment not yet confirmed by Stripe.',
      });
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
          status: 'missing_subscription',
          message: 'Subscription record is still initializing.',
        },
        { status: 202 }
      );
    }

    const liveSubStatus = subscriptionObj.status;
    const isEntitledNow = liveSubStatus === 'active' || liveSubStatus === 'trialing';
    const periodEndUnixMs = subscriptionObj.current_period_end
      ? subscriptionObj.current_period_end * 1000
      : 0;

    if (!isEntitledNow || (periodEndUnixMs > 0 && periodEndUnixMs <= Date.now())) {
      return NextResponse.json({
        isPro: false,
        status: liveSubStatus,
        message: `Subscription is currently ${liveSubStatus}.`,
      });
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
          { status: 500 }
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
        amountPaid:
          cycle === 'annual'
            ? resolvedPlan === 'starter'
              ? '$79.00'
              : '$149.00'
            : resolvedPlan === 'starter'
            ? '$9.00'
            : '$19.00',
        nextBillingDate: currentPeriodEnd,
        invoiceId: session.invoice || session.id,
      }).catch((err) => console.warn('[VERIFY SESSION EMAIL WARNING]:', err.message));
    }

    return NextResponse.json({
      isPro: true,
      status: liveSubStatus,
      plan: resolvedPlan,
      userId: userId || null,
      message: 'Subscription activated successfully!',
    });
  } catch (err) {
    console.error('[VERIFY SESSION ERROR]:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to verify checkout session' },
      { status: 500 }
    );
  }
}
