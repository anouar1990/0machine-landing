import { NextResponse } from 'next/server';
import {
  getSupabaseAdminClient,
  resolveStripeClientAndCredentials,
} from '../../lib/payment-vault';
import { extractBearerToken } from '../../lib/checkout-security.js';
import { resolveSafeRedirectOrigin } from '../../lib/staging-guard.js';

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

function resolveSafeReturnOrigin(candidateReturnUrl) {
  return resolveSafeRedirectOrigin(candidateReturnUrl);
}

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
    const isEmailVerified = Boolean(authData.user.email_confirmed_at);

    const body = await req.json().catch(() => ({}));
    const safeOrigin = resolveSafeReturnOrigin(
      body && typeof body === 'object' ? body.returnUrl : undefined
    );

    const { stripe } = await resolveStripeClientAndCredentials(supabaseAdmin);

    let customerId = null;

    // 1. Look up stripe_customer_id strictly by verified JWT user_id
    const { data: settings } = await supabaseAdmin
      .from('user_settings')
      .select('stripe_customer_id')
      .eq('user_id', verifiedUserId)
      .maybeSingle();

    if (settings?.stripe_customer_id) {
      customerId = settings.stripe_customer_id;
    }

    // 2. Fallback to verified JWT email only when email ownership is confirmed
    if (!customerId && isEmailVerified && verifiedUserEmail) {
      const customers = await stripe.customers.list({
        email: verifiedUserEmail,
        limit: 1,
      });

      if (customers.data.length > 0) {
        customerId = customers.data[0].id;

        await supabaseAdmin
          .from('user_settings')
          .update({ stripe_customer_id: customerId })
          .eq('user_id', verifiedUserId);
      }
    }

    if (!customerId) {
      return NextResponse.json(
        {
          error:
            'No active Stripe billing customer was found for your account. Please subscribe to access the billing portal.',
        },
        { status: 404, headers: responseHeaders }
      );
    }

    // 3. Create Stripe Billing Portal session
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${safeOrigin}/settings`,
    });

    console.log(`[CUSTOMER PORTAL] Created portal session for user: ${verifiedUserId}`);
    return NextResponse.json({ url: portalSession.url }, { headers: responseHeaders });
  } catch (err) {
    console.error('[CUSTOMER PORTAL ERROR]:', err);
    return NextResponse.json(
      { error: 'Failed to create customer portal session.' },
      { status: 500, headers: responseHeaders }
    );
  }
}
