import { NextResponse } from 'next/server';
import {
  PRO_STRIPE_PRICE_IDS,
  STARTER_STRIPE_PRICE_IDS,
  getSupabaseAdminClient,
  resolveAuthUserIdByEmail,
  resolveStripeClientAndCredentials,
  sendSubscriptionReceiptOnce,
} from '../../../lib/payment-vault';
import { sendMetaCapiPurchase } from '../../../lib/meta-capi.js';
import { sendSaleChaChingPush } from '../../../lib/pushover-alerts.js';
import { sendSaleChaChingBark } from '../../../lib/bark-alerts.js';
import {
  attributeEmailRevenue,
  handleCheckoutExpired,
  markCheckoutRecovered,
} from '../../../lib/email-flows.js';

export const runtime = 'nodejs';
export const maxDuration = 60;

const STRIPE_STALE_PROCESSING_MS = 2 * 60 * 1000;

async function claimStripeWebhookEvent(supabaseAdmin, eventId, eventType) {
  const nowIso = new Date().toISOString();
  const { error: insertErr } = await supabaseAdmin.from('stripe_webhook_events').insert({
    event_id: eventId,
    event_type: eventType,
    status: 'processing',
    processed_at: nowIso,
  });

  if (!insertErr) {
    return { claimed: true, duplicate: false };
  }

  if (insertErr.code !== '23505') {
    throw insertErr;
  }

  const { data: existing, error: selErr } = await supabaseAdmin
    .from('stripe_webhook_events')
    .select('status, processed_at')
    .eq('event_id', eventId)
    .maybeSingle();

  if (selErr) throw selErr;
  if (!existing) {
    return { claimed: false, duplicate: true };
  }

  if (existing.status === 'processed') {
    return { claimed: false, duplicate: true };
  }

  const ageMs = Date.now() - new Date(existing.processed_at || 0).getTime();
  if (existing.status === 'processing' && ageMs >= STRIPE_STALE_PROCESSING_MS) {
    const { data: reclaimed, error: reclaimErr } = await supabaseAdmin
      .from('stripe_webhook_events')
      .update({ processed_at: nowIso, event_type: eventType })
      .eq('event_id', eventId)
      .eq('status', 'processing')
      .eq('processed_at', existing.processed_at)
      .select('event_id');

    if (!reclaimErr && Array.isArray(reclaimed) && reclaimed.length > 0) {
      return { claimed: true, duplicate: false, reclaimed: true };
    }
  }

  return { claimed: false, duplicate: true };
}

async function completeStripeWebhookEvent(supabaseAdmin, eventId) {
  await supabaseAdmin
    .from('stripe_webhook_events')
    .update({
      status: 'processed',
      processed_at: new Date().toISOString(),
    })
    .eq('event_id', eventId);
}

async function releaseStripeWebhookEvent(supabaseAdmin, eventId) {
  await supabaseAdmin
    .from('stripe_webhook_events')
    .delete()
    .eq('event_id', eventId)
    .eq('status', 'processing');
}

export async function POST(req) {
  let supabaseAdmin;
  let stripe;
  let webhookSecret;

  try {
    supabaseAdmin = getSupabaseAdminClient();
    const resolved = await resolveStripeClientAndCredentials(supabaseAdmin);
    stripe = resolved.stripe;
    webhookSecret = resolved.creds.webhookSecret;
  } catch (configErr) {
    console.error('[STRIPE WEBHOOK CONFIG ERROR]', configErr.message);
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }

  const bodyText = await req.text();
  const sig = req.headers.get('stripe-signature');

  // 1. Strict Signature & Secret Validation (Zero Unsigned Fallback)
  if (!webhookSecret) {
    console.error('[STRIPE WEBHOOK ERROR] STRIPE_WEBHOOK_SECRET is not configured.');
    return NextResponse.json({ error: 'Server webhook secret unconfigured' }, { status: 500 });
  }

  if (!sig) {
    console.warn('[STRIPE WEBHOOK SECURITY ALERT] Webhook request received without stripe-signature header.');
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(bodyText, sig, webhookSecret);
  } catch (err) {
    console.error(`[STRIPE WEBHOOK SECURITY ALERT] Signature verification failed: ${err.message}`);
    return NextResponse.json({ error: `Webhook Signature Verification Failed: ${err.message}` }, { status: 400 });
  }

  console.log(`[STRIPE WEBHOOK] Verified signature for event: ${event.type} [ID: ${event.id}]`);

  // 2. Atomic Claim-First Idempotency Check
  try {
    const claim = await claimStripeWebhookEvent(supabaseAdmin, event.id, event.type);
    if (!claim.claimed) {
      console.log(`[STRIPE WEBHOOK IDEMPOTENCY] Event ${event.id} already processed or in-flight. Returning HTTP 200.`);
      return NextResponse.json({ received: true, duplicate: true });
    }
  } catch (idempotencyErr) {
    console.error('[STRIPE WEBHOOK IDEMPOTENCY ERROR]:', idempotencyErr.message);
    return NextResponse.json({ error: 'Webhook idempotency lock failed' }, { status: 500 });
  }

  // 3. Subscription & AI Credit Lifecycle Event Routing
  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object;
        console.log(`[STRIPE WEBHOOK] Handling ${event.type} [Session: ${session.id}, payment_status: ${session.payment_status}]`);

        const isPaymentCleared =
          session.payment_status === 'paid' || session.payment_status === 'no_payment_required';

        if (!isPaymentCleared) {
          console.log(
            `[STRIPE WEBHOOK] Session ${session.id} payment_status is "${session.payment_status}" (awaiting async settlement).`
          );
          break;
        }

        // 1. Handle Subscription Checkout Sessions
        if (session.mode === 'subscription') {
          const userId = session.metadata?.userId || session.client_reference_id || '';
          const customerId = typeof session.customer === 'object' ? session.customer?.id : session.customer;
          const subscriptionId =
            typeof session.subscription === 'object' ? session.subscription?.id : session.subscription;
          const customerEmail = session.customer_details?.email || session.customer_email || '';
          const requestedPlan = session.metadata?.plan === 'starter' ? 'starter' : 'pro';
          let cycle = session.metadata?.cycle === 'annual' ? 'annual' : 'monthly';

          let subscriptionStatus = 'active';
          let currentPeriodEnd = new Date(
            Date.now() + (cycle === 'annual' ? 365 : 30) * 24 * 60 * 60 * 1000
          ).toISOString();
          let priceId = null;

          if (subscriptionId && typeof subscriptionId === 'string') {
            try {
              const sub = await stripe.subscriptions.retrieve(subscriptionId);
              subscriptionStatus = sub.status;
              priceId = sub.items?.data[0]?.price?.id || null;
              const interval = sub.items?.data[0]?.price?.recurring?.interval;
              if (interval === 'year') cycle = 'annual';
              else if (interval === 'month') cycle = 'monthly';
              if (sub.current_period_end) {
                currentPeriodEnd = new Date(sub.current_period_end * 1000).toISOString();
              }
            } catch (subErr) {
              console.warn('[STRIPE WEBHOOK] Could not retrieve subscription details from Stripe:', subErr.message);
            }
          }

          let resolvedPlan = requestedPlan;
          if (priceId) {
            if (PRO_STRIPE_PRICE_IDS.has(priceId)) resolvedPlan = 'pro';
            else if (STARTER_STRIPE_PRICE_IDS.has(priceId)) resolvedPlan = 'starter';
          }

          await updateUserSubscriptionInSupabase({
            supabaseAdmin,
            stripe,
            requireTargetUser: true,
            userId,
            customerEmail,
            customerId,
            subscriptionId,
            plan: resolvedPlan,
            cycle,
            status: subscriptionStatus,
            priceId,
            currentPeriodEnd,
            cancelAtPeriodEnd: false,
          });

          const subAmountUsd =
            typeof session.amount_total === 'number' && session.amount_total > 0
              ? session.amount_total / 100
              : 0;
          if (subAmountUsd > 0) {
            const txId = String(session.invoice || session.id);
            await sendMetaCapiPurchase({
              eventId: `purchase_${txId}`,
              email: customerEmail,
              userId: userId || undefined,
              value: subAmountUsd,
              currency: String(session.currency || 'usd').toUpperCase(),
              contentName: `${resolvedPlan}_${cycle}`,
              orderId: txId,
            });
            await sendSaleChaChingPush({
              amountUsd: subAmountUsd,
              currency: String(session.currency || 'usd').toUpperCase(),
              productLabel: `${resolvedPlan === 'starter' ? 'Starter' : 'Pro'} (${cycle})`,
              customerEmail,
              orderId: txId,
            }).catch((pushErr) => {
              console.warn('[STRIPE WEBHOOK] Pushover sale alert warning:', pushErr?.message || pushErr);
            });
            await sendSaleChaChingBark({
              amountUsd: subAmountUsd,
              currency: String(session.currency || 'usd').toUpperCase(),
              productLabel: `${resolvedPlan === 'starter' ? 'Starter' : 'Pro'} (${cycle})`,
              customerEmail,
              orderId: txId,
            }).catch((barkErr) => {
              console.warn('[STRIPE WEBHOOK] Bark sale alert warning:', barkErr?.message || barkErr);
            });
          }

          // Send confirmation receipt email atomically (at most once across webhook + verify-session)
          if (customerEmail) {
            await markCheckoutRecovered(supabaseAdmin, {
              sessionId: session.id,
              email: customerEmail,
              amountUsd: subAmountUsd,
              orderId: String(session.invoice || session.id),
            }).catch((recErr) => {
              console.warn('[STRIPE WEBHOOK] Mark checkout recovered warning:', recErr?.message || recErr);
            });
            const receiptKey = `stripe_sub_${session.invoice || subscriptionId || session.id}`;
            await sendSubscriptionReceiptOnce(supabaseAdmin, receiptKey, {
              userEmail: customerEmail,
              planName: resolvedPlan === 'starter' ? '0machine Starter' : '0machine Pro Workshop',
              billingCycle: cycle,
              amountPaid:
                cycle === 'annual'
                  ? resolvedPlan === 'starter'
                    ? '$59.00'
                    : '$149.00'
                  : resolvedPlan === 'starter'
                  ? '$9.00'
                  : '$19.00',
              nextBillingDate: currentPeriodEnd,
              invoiceId: session.invoice || session.id,
            }).catch((emailErr) => {
              console.warn('[STRIPE WEBHOOK] Email delivery warning:', emailErr.message);
            });
          }
        }
        // 2. Handle AI Credit Recharge Packages (One-Time Payment)
        else if (session.metadata?.type === 'ai_recharge') {
          let userId = session.metadata?.userId || session.client_reference_id || null;
          const customerEmail =
            session.customer_details?.email ||
            session.customer_email ||
            session.metadata?.userEmail ||
            '';
          const credits = parseInt(session.metadata?.credits, 10);
          const packageId = session.metadata?.packageId || 'pack_100';
          const paymentRef =
            typeof session.payment_intent === 'string' && session.payment_intent
              ? session.payment_intent
              : session.id;

          if (!userId && customerEmail) {
            userId = await resolveAuthUserIdByEmail(supabaseAdmin, customerEmail);
          }

          if (!userId || !Number.isInteger(credits) || credits <= 0) {
            throw new Error(
              `AI Recharge session ${session.id} could not resolve target userId (${userId || 'null'}) or valid credits (${credits}).`
            );
          }

          console.log(`[STRIPE WEBHOOK] Crediting ${credits} AI credits to user ${userId} (Stripe Ref: ${paymentRef})`);
          const { data: rpcResult, error: rpcErr } = await supabaseAdmin.rpc('add_ai_credits', {
            p_user_id: userId,
            p_credits: credits,
            p_reference_id: paymentRef,
            p_description: `Purchased AI Recharge: ${credits} credits (${packageId})`,
          });

          if (rpcErr) {
            console.error('[STRIPE WEBHOOK] Failed to add AI credits in Supabase:', rpcErr);
            throw new Error(`Failed to credit AI wallet: ${rpcErr.message}`);
          }

          console.log('[STRIPE WEBHOOK] AI Credits added successfully. New balance:', rpcResult?.balance);

          const rechargeAmountUsd =
            typeof session.amount_total === 'number' && session.amount_total > 0
              ? session.amount_total / 100
              : 0;
          if (rechargeAmountUsd > 0) {
            await sendMetaCapiPurchase({
              eventId: `purchase_${paymentRef}`,
              email: customerEmail,
              userId,
              value: rechargeAmountUsd,
              currency: String(session.currency || 'usd').toUpperCase(),
              contentName: packageId,
              orderId: paymentRef,
            });
            await sendSaleChaChingPush({
              amountUsd: rechargeAmountUsd,
              currency: String(session.currency || 'usd').toUpperCase(),
              productLabel: `AI Credits (${credits} cr · ${packageId})`,
              customerEmail,
              orderId: paymentRef,
            }).catch((pushErr) => {
              console.warn('[STRIPE WEBHOOK] Pushover recharge alert warning:', pushErr?.message || pushErr);
            });
            await sendSaleChaChingBark({
              amountUsd: rechargeAmountUsd,
              currency: String(session.currency || 'usd').toUpperCase(),
              productLabel: `AI Credits (${credits} cr · ${packageId})`,
              customerEmail,
              orderId: paymentRef,
            }).catch((barkErr) => {
              console.warn('[STRIPE WEBHOOK] Bark recharge alert warning:', barkErr?.message || barkErr);
            });
            if (customerEmail) {
              await attributeEmailRevenue(supabaseAdmin, {
                email: customerEmail,
                amountUsd: rechargeAmountUsd,
                orderId: paymentRef,
              }).catch((attrErr) => {
                console.warn('[STRIPE WEBHOOK] AI recharge attribution warning:', attrErr?.message || attrErr);
              });
            }
          }

          if (customerEmail) {
            await markCheckoutRecovered(supabaseAdmin, {
              sessionId: session.id,
              email: customerEmail,
            }).catch((recErr) => {
              console.warn('[STRIPE WEBHOOK] Mark AI checkout recovered warning:', recErr?.message || recErr);
            });
          }

          const customerId = typeof session.customer === 'object' ? session.customer?.id : session.customer;
          if (customerId) {
            try {
              await supabaseAdmin
                .from('user_settings')
                .update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() })
                .eq('user_id', userId);
            } catch {
              // Non-fatal optional customer ID linkage on credit top-up
            }
          }
        }
        // Ignore unrelated non-AI one-time payment sessions cleanly (avoid 500 retry loops)
        else if (session.mode === 'payment') {
          console.log(
            `[STRIPE WEBHOOK] Ignoring non-AI one-time payment session ${session.id} (type: ${session.metadata?.type || 'none'}).`
          );
        }
        break;
      }

      case 'checkout.session.expired': {
        const session = event.data.object;
        const customerEmail =
          session.customer_details?.email ||
          session.customer_email ||
          session.metadata?.userEmail ||
          '';
        await handleCheckoutExpired(supabaseAdmin, {
          sessionId: session.id,
          email: customerEmail,
        }).catch((expErr) => {
          console.warn('[STRIPE WEBHOOK] Checkout expired email flow warning:', expErr?.message || expErr);
        });
        break;
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object;
        console.log(`[STRIPE WEBHOOK] Handling customer.subscription.updated [Sub: ${subscription.id}]`);

        const customerId = typeof subscription.customer === 'object' ? subscription.customer?.id : subscription.customer;
        const subscriptionId = subscription.id;
        const userId = subscription.metadata?.userId || '';
        const priceId = subscription.items?.data[0]?.price?.id || null;
        const status = subscription.status;
        const cycle = subscription.items?.data[0]?.price?.recurring?.interval === 'year' ? 'annual' : 'monthly';
        const cancelAtPeriodEnd = subscription.cancel_at_period_end || false;
        const currentPeriodEnd = subscription.current_period_end
          ? new Date(subscription.current_period_end * 1000).toISOString()
          : new Date().toISOString();

        let resolvedPlan = 'pro';
        if (priceId) {
          if (STARTER_STRIPE_PRICE_IDS.has(priceId)) resolvedPlan = 'starter';
          else if (PRO_STRIPE_PRICE_IDS.has(priceId)) resolvedPlan = 'pro';
        }

        const isEntitled = status === 'active' || status === 'trialing' || status === 'past_due';
        const finalPlan = isEntitled ? resolvedPlan : 'free';

        await updateUserSubscriptionInSupabase({
          supabaseAdmin,
          stripe,
          requireTargetUser: false,
          userId,
          customerId,
          subscriptionId,
          plan: finalPlan,
          cycle,
          status,
          priceId,
          currentPeriodEnd,
          cancelAtPeriodEnd,
        });

        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        console.log(`[STRIPE WEBHOOK] Handling customer.subscription.deleted [Sub: ${subscription.id}]`);

        const customerId = typeof subscription.customer === 'object' ? subscription.customer?.id : subscription.customer;
        const subscriptionId = subscription.id;
        const userId = subscription.metadata?.userId || '';

        await updateUserSubscriptionInSupabase({
          supabaseAdmin,
          stripe,
          requireTargetUser: false,
          userId,
          customerId,
          subscriptionId,
          plan: 'free',
          status: 'canceled',
          priceId: null,
          currentPeriodEnd: new Date().toISOString(),
          cancelAtPeriodEnd: false,
        });

        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        console.warn(`[STRIPE WEBHOOK] Handling invoice.payment_failed for Customer: ${invoice.customer}, Invoice: ${invoice.id}`);

        if (invoice.subscription) {
          await updateUserSubscriptionInSupabase({
            supabaseAdmin,
            stripe,
            requireTargetUser: false,
            customerId: typeof invoice.customer === 'object' ? invoice.customer?.id : invoice.customer,
            subscriptionId:
              typeof invoice.subscription === 'object' ? invoice.subscription?.id : invoice.subscription,
            customerEmail: invoice.customer_email || '',
            status: 'past_due',
          });
        }
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object;
        console.log(`[STRIPE WEBHOOK] Handling invoice.payment_succeeded for Customer: ${invoice.customer}, Invoice: ${invoice.id}`);

        const subscriptionId =
          typeof invoice.subscription === 'object' ? invoice.subscription?.id : invoice.subscription;
        if (subscriptionId) {
          const sub = await stripe.subscriptions.retrieve(subscriptionId);
          const priceId = sub.items?.data[0]?.price?.id || null;
          let resolvedPlan = 'pro';
          if (priceId && STARTER_STRIPE_PRICE_IDS.has(priceId)) resolvedPlan = 'starter';

          await updateUserSubscriptionInSupabase({
            supabaseAdmin,
            stripe,
            requireTargetUser: false,
            userId: sub.metadata?.userId || '',
            customerId: typeof invoice.customer === 'object' ? invoice.customer?.id : invoice.customer,
            subscriptionId,
            customerEmail: invoice.customer_email || '',
            plan: sub.status === 'active' || sub.status === 'trialing' ? resolvedPlan : 'free',
            status: sub.status,
            priceId,
            currentPeriodEnd: sub.current_period_end
              ? new Date(sub.current_period_end * 1000).toISOString()
              : null,
            cancelAtPeriodEnd: sub.cancel_at_period_end || false,
          });

          if (
            invoice.billing_reason !== 'subscription_create' &&
            typeof invoice.amount_paid === 'number' &&
            invoice.amount_paid > 0
          ) {
            await sendMetaCapiPurchase({
              eventId: `purchase_${invoice.id}`,
              email: invoice.customer_email || '',
              userId: sub.metadata?.userId || undefined,
              value: invoice.amount_paid / 100,
              currency: String(invoice.currency || 'usd').toUpperCase(),
              contentName: `${resolvedPlan}_renewal`,
              orderId: String(invoice.id),
            });
          }
        }
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object;
        const isFullRefund =
          charge?.refunded === true ||
          (typeof charge?.amount === 'number' &&
            charge.amount > 0 &&
            typeof charge?.amount_refunded === 'number' &&
            charge.amount_refunded >= charge.amount);

        if (!isFullRefund) {
          console.log(`[STRIPE WEBHOOK] Partial refund noted for charge ${charge?.id}; access preserved.`);
          break;
        }

        const customerId =
          typeof charge.customer === 'object' ? charge.customer?.id : charge.customer;
        const paymentIntentRef =
          typeof charge.payment_intent === 'object'
            ? charge.payment_intent?.id
            : charge.payment_intent;

        console.warn(
          `[STRIPE WEBHOOK] Handling full charge.refunded [Charge: ${charge?.id}, Customer: ${customerId || 'none'}, Invoice: ${charge?.invoice || 'none'}]`
        );

        if (charge.invoice && customerId) {
          await updateUserSubscriptionInSupabase({
            supabaseAdmin,
            stripe,
            requireTargetUser: false,
            customerId,
            customerEmail: charge.billing_details?.email || '',
            plan: 'free',
            status: 'canceled',
            priceId: null,
            currentPeriodEnd: new Date().toISOString(),
            cancelAtPeriodEnd: false,
          });
        } else if (paymentIntentRef) {
          const { data: creditTx } = await supabaseAdmin
            .from('ai_credit_transactions')
            .select('id, user_id, amount')
            .eq('reference_id', paymentIntentRef)
            .maybeSingle();
          if (creditTx) {
            console.warn(
              `[STRIPE WEBHOOK] MANUAL REVIEW REQUIRED: Refunded AI credit purchase ${paymentIntentRef} for user ${creditTx.user_id} (tx: ${creditTx.id}).`
            );
          }
        }
        break;
      }

      case 'charge.dispute.created': {
        const dispute = event.data.object;
        let customerId = null;
        let customerEmail = '';

        if (dispute?.charge) {
          if (typeof dispute.charge === 'object') {
            customerId =
              typeof dispute.charge.customer === 'object'
                ? dispute.charge.customer?.id
                : dispute.charge.customer;
            customerEmail = dispute.charge.billing_details?.email || '';
          } else if (typeof dispute.charge === 'string') {
            try {
              const retrievedCharge = await stripe.charges.retrieve(dispute.charge);
              customerId =
                typeof retrievedCharge.customer === 'object'
                  ? retrievedCharge.customer?.id
                  : retrievedCharge.customer;
              customerEmail = retrievedCharge.billing_details?.email || '';
            } catch (chErr) {
              console.warn('[STRIPE WEBHOOK] Could not retrieve disputed charge:', chErr?.message);
            }
          }
        }

        console.warn(
          `[STRIPE WEBHOOK] Handling charge.dispute.created [Dispute: ${dispute?.id}, Customer: ${customerId || 'none'}]`
        );

        if (customerId || customerEmail) {
          await updateUserSubscriptionInSupabase({
            supabaseAdmin,
            stripe,
            requireTargetUser: false,
            customerId,
            customerEmail,
            plan: 'free',
            status: 'canceled',
            priceId: null,
            currentPeriodEnd: new Date().toISOString(),
            cancelAtPeriodEnd: false,
          });
        }
        break;
      }

      default:
        console.log(`[STRIPE WEBHOOK] Unhandled event type: ${event.type}`);
    }

    // 4. Mark Claimed Event Processed
    await completeStripeWebhookEvent(supabaseAdmin, event.id);
    return NextResponse.json({ received: true });
  } catch (err) {
    await releaseStripeWebhookEvent(supabaseAdmin, event.id).catch(() => {});
    console.error('[STRIPE WEBHOOK PROCESSING ERROR]:', err);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}

/**
 * Updates user subscription state in Supabase safely using the service-role client.
 * Matches user by userId, stripe_customer_id, stripe_subscription_id, or O(1) auth email lookup.
 */
async function updateUserSubscriptionInSupabase({
  supabaseAdmin,
  stripe,
  requireTargetUser = false,
  userId,
  customerEmail,
  customerId,
  subscriptionId,
  plan,
  cycle,
  status,
  priceId,
  currentPeriodEnd,
  cancelAtPeriodEnd = false,
}) {
  let targetUserId = userId || '';

  // 1. Look up by stripe_customer_id in user_settings
  if (!targetUserId && customerId) {
    const { data: userByCust, error: custLookupErr } = await supabaseAdmin
      .from('user_settings')
      .select('user_id')
      .eq('stripe_customer_id', customerId)
      .maybeSingle();

    if (custLookupErr) throw custLookupErr;
    if (userByCust?.user_id) {
      targetUserId = userByCust.user_id;
    }
  }

  // 2. Look up by stripe_subscription_id in user_settings
  if (!targetUserId && subscriptionId) {
    const { data: userBySub, error: subLookupErr } = await supabaseAdmin
      .from('user_settings')
      .select('user_id')
      .eq('stripe_subscription_id', subscriptionId)
      .maybeSingle();

    if (subLookupErr) throw subLookupErr;
    if (userBySub?.user_id) {
      targetUserId = userBySub.user_id;
    }
  }

  // 3. Resolve email from Stripe Customer if out-of-order lifecycle event arrived without email
  let resolvedEmail = customerEmail || '';
  if (!targetUserId && !resolvedEmail && customerId && stripe) {
    try {
      const stripeCustomer = await stripe.customers.retrieve(customerId);
      if (stripeCustomer && !stripeCustomer.deleted && stripeCustomer.email) {
        resolvedEmail = stripeCustomer.email;
      }
    } catch {
      // ignore Stripe customer lookup warning
    }
  }

  // 4. Fallback: Direct O(1) lookup in auth.users by email (with full multi-page fallback)
  if (!targetUserId && resolvedEmail) {
    targetUserId = (await resolveAuthUserIdByEmail(supabaseAdmin, resolvedEmail)) || '';
  }

  if (!targetUserId) {
    const msg = `Could not match target user ID (Customer: ${customerId || 'none'}, Sub: ${subscriptionId || 'none'}, Email: ${resolvedEmail || 'none'}).`;
    if (requireTargetUser) {
      throw new Error(msg);
    }
    console.warn(`[STRIPE WEBHOOK DB UPDATE WARNING] ${msg}`);
    return;
  }

  const updateData = {
    updated_at: new Date().toISOString(),
  };

  if (plan !== undefined) updateData.plan = plan;
  if (cycle !== undefined) updateData.billing_cycle = cycle;
  if (status !== undefined) updateData.subscription_status = status;
  if (customerId !== undefined) updateData.stripe_customer_id = customerId;
  if (subscriptionId !== undefined) updateData.stripe_subscription_id = subscriptionId;
  if (priceId !== undefined) updateData.subscription_price_id = priceId;
  if (currentPeriodEnd !== undefined) updateData.current_period_end = currentPeriodEnd;
  if (cancelAtPeriodEnd !== undefined) updateData.cancel_at_period_end = cancelAtPeriodEnd;

  const { error: updateError } = await supabaseAdmin
    .from('user_settings')
    .upsert(
      {
        user_id: targetUserId,
        ...updateData,
      },
      { onConflict: 'user_id' }
    );

  if (updateError) {
    throw new Error(`Supabase user_settings upsert failed for ${targetUserId}: ${updateError.message}`);
  }
}
