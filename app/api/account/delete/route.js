import { NextResponse } from 'next/server';
import {
  getSupabaseAdminClient,
  resolveStripeClientAndCredentials,
} from '../../../lib/payment-vault';
import { extractBearerToken } from '../../../lib/checkout-security.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const responseHeaders = {
  ...corsHeaders,
  'Cache-Control': 'no-store',
};

const CANCELABLE_STATUSES = new Set(['active', 'trialing', 'past_due', 'unpaid']);

const USER_TABLES_TO_DELETE = [
  'project_time_logs',
  'projects',
  'materials',
  'clients',
  'machine_profiles',
  'business_settings',
  'invoices',
  'user_downloads',
  'ai_conversations',
  'user_settings',
];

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
    if (authErr || !authData?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid or expired authentication token.' },
        { status: 401, headers: responseHeaders }
      );
    }

    const userId = authData.user.id;

    // 1. Load billing metadata before deleting rows
    const { data: settings, error: settingsErr } = await supabaseAdmin
      .from('user_settings')
      .select('plan, subscription_status, stripe_customer_id, stripe_subscription_id')
      .eq('user_id', userId)
      .maybeSingle();

    if (settingsErr && settingsErr.code !== '42P01') {
      console.error('[ACCOUNT DELETE] Failed to read user_settings:', settingsErr.message);
      return NextResponse.json(
        { error: 'Unable to verify billing state. Account was not deleted.' },
        { status: 500, headers: responseHeaders }
      );
    }

    // 2. Fail closed if any active/paid Stripe subscription cannot be canceled
    const hasStripeLink = Boolean(
      settings?.stripe_subscription_id || settings?.stripe_customer_id
    );
    const hasPaidOrActiveState =
      (settings?.plan && settings.plan !== 'free') ||
      CANCELABLE_STATUSES.has(String(settings?.subscription_status || '').toLowerCase());

    if (hasStripeLink) {
      try {
        const { stripe } = await resolveStripeClientAndCredentials(supabaseAdmin);
        const canceledSubIds = new Set();

        if (settings?.stripe_subscription_id) {
          try {
            const sub = await stripe.subscriptions.retrieve(settings.stripe_subscription_id);
            if (CANCELABLE_STATUSES.has(sub.status)) {
              await stripe.subscriptions.cancel(sub.id);
              canceledSubIds.add(sub.id);
            }
          } catch (subErr) {
            if (subErr?.code !== 'resource_missing') {
              throw subErr;
            }
          }
        }

        if (settings?.stripe_customer_id) {
          const list = await stripe.subscriptions.list({
            customer: settings.stripe_customer_id,
            status: 'all',
            limit: 100,
          });
          for (const sub of list.data || []) {
            if (CANCELABLE_STATUSES.has(sub.status) && !canceledSubIds.has(sub.id)) {
              await stripe.subscriptions.cancel(sub.id);
              canceledSubIds.add(sub.id);
            }
          }
        }
      } catch (stripeErr) {
        console.error('[ACCOUNT DELETE] Stripe cancellation failed:', stripeErr?.message);
        if (hasPaidOrActiveState || settings?.stripe_subscription_id) {
          return NextResponse.json(
            {
              error:
                'Could not cancel active Stripe subscription; account was not deleted. Please cancel in Manage Subscription first or contact support@0machine.com.',
            },
            { status: 502, headers: responseHeaders }
          );
        }
      }
    }

    // 3. Delete user-owned database records (ignoring missing tables)
    for (const table of USER_TABLES_TO_DELETE) {
      const { error: delErr } = await supabaseAdmin.from(table).delete().eq('user_id', userId);
      if (delErr && delErr.code !== '42P01') {
        console.warn(`[ACCOUNT DELETE] Warning deleting ${table}:`, delErr.message);
      }
    }

    // 4. Delete Supabase Auth account so user cannot sign back in
    const { error: authDelErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authDelErr) {
      console.error('[ACCOUNT DELETE] Failed to delete auth user:', authDelErr.message);
      return NextResponse.json(
        { error: 'Unable to complete account deletion. Please contact support@0machine.com.' },
        { status: 500, headers: responseHeaders }
      );
    }

    return NextResponse.json({ deleted: true }, { headers: responseHeaders });
  } catch (err) {
    console.error('[ACCOUNT DELETE ERROR]:', err);
    return NextResponse.json(
      { error: 'Failed to delete account.' },
      { status: 500, headers: responseHeaders }
    );
  }
}
