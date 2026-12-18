import { NextResponse } from 'next/server';
import { getSupabaseAdminClient, resolveGatewayCredentials } from '../../lib/payment-vault';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const PUBLIC_GATEWAYS_CACHE_CONTROL =
  'public, max-age=30, s-maxage=60, stale-while-revalidate=300';

export async function OPTIONS() {
  return NextResponse.json(
    {},
    {
      headers: {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=86400',
      },
    }
  );
}

export async function GET() {
  try {
    const supabaseAdmin = getSupabaseAdminClient();
    const { data, error } = await supabaseAdmin
      .from('payment_gateways')
      .select(
        'id, display_name, subtitle, enabled, mode, sort_order, supports_subscriptions, supports_ai_credits, public_config, encrypted_secrets'
      )
      .eq('enabled', true)
      .order('sort_order', { ascending: true });

    if (error) throw error;

    const activeGateways = (data || [])
      .filter((row) => resolveGatewayCredentials(row).isConfigured)
      .map((row) => ({
        id: row.id,
        display_name: row.display_name,
        subtitle: row.subtitle,
        short_label: row.public_config?.short_label || row.display_name,
        badge: row.public_config?.badge || null,
        supports_subscriptions: Boolean(row.supports_subscriptions),
        supports_ai_credits: Boolean(row.supports_ai_credits),
      }));

    // Always ensure Stripe fallback if table hasn't been configured yet and STRIPE_SECRET_KEY exists
    if (activeGateways.length === 0 && process.env.STRIPE_SECRET_KEY) {
      activeGateways.push({
        id: 'stripe',
        display_name: 'Stripe (Cards, Apple Pay, Google Pay)',
        subtitle: 'Dynamic checkout: Visa, Mastercard, Apple Pay, Google Pay & Link',
        short_label: 'Card / Apple Pay',
        badge: 'Instant',
        supports_subscriptions: true,
        supports_ai_credits: true,
      });
    }

    const stripeRow = (data || []).find((row) => row.id === 'stripe');
    let stripeMode = 'unknown';
    if (stripeRow) {
      const sCreds = resolveGatewayCredentials(stripeRow);
      if (/^(?:sk|rk)_test_/i.test(sCreds.secretKey || '') || /^pk_test_/i.test(sCreds.publishableKey || '')) {
        stripeMode = 'test';
      } else if (/^(?:sk|rk)_live_/i.test(sCreds.secretKey || '') || /^pk_live_/i.test(sCreds.publishableKey || '')) {
        stripeMode = 'live';
      } else if (stripeRow.mode === 'sandbox') {
        stripeMode = 'test';
      } else if (stripeRow.mode === 'live') {
        stripeMode = 'live';
      }
    } else if (process.env.STRIPE_SECRET_KEY) {
      if (/^(?:sk|rk)_test_/i.test(process.env.STRIPE_SECRET_KEY)) stripeMode = 'test';
      else if (/^(?:sk|rk)_live_/i.test(process.env.STRIPE_SECRET_KEY)) stripeMode = 'live';
    }

    return NextResponse.json(
      { ok: true, gateways: activeGateways, stripeMode },
      {
        headers: {
          ...corsHeaders,
          'Cache-Control': PUBLIC_GATEWAYS_CACHE_CONTROL,
        },
      }
    );
  } catch (err) {
    console.warn('[PAYMENT GATEWAYS PUBLIC LIST FALLBACK]', err.message);
    return NextResponse.json(
      {
        ok: true,
        gateways: [
          {
            id: 'stripe',
            display_name: 'Stripe (Cards, Apple Pay, Google Pay)',
            subtitle: 'Dynamic checkout: Visa, Mastercard, Apple Pay, Google Pay & Link',
            short_label: 'Card / Apple Pay',
            badge: 'Instant',
            supports_subscriptions: true,
            supports_ai_credits: true,
          },
        ],
      },
      {
        headers: {
          ...corsHeaders,
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}
