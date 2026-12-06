import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Server configuration error: missing Supabase service role credentials.');
  }
  return createClient(supabaseUrl, serviceRoleKey);
}

function extractBearerToken(req) {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  return null;
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET(req) {
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch (configErr) {
    console.error('[AI WALLET CONFIG ERROR]:', configErr.message);
    return NextResponse.json(
      { error: 'Server configuration error.' },
      { status: 500, headers: corsHeaders }
    );
  }

  try {
    // 1. Require and verify Supabase Bearer token server-side
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized: Missing authentication token.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid or expired authentication token.' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Derive userId exclusively from verified Supabase user (ignore any ?userId= param)
    const userId = authData.user.id;

    // 2. Fetch or initialize wallet atomically for verified user
    const { data: walletData, error: walletErr } = await supabaseAdmin.rpc('get_or_create_ai_wallet', {
      p_user_id: userId,
    });

    if (walletErr) {
      console.error('[AI WALLET API] Error fetching wallet:', walletErr.message);
      return NextResponse.json(
        { error: 'Failed to retrieve AI wallet.' },
        { status: 500, headers: corsHeaders }
      );
    }

    // 3. Fetch recent credit ledger transactions scoped to verified user
    const { data: transactions, error: txErr } = await supabaseAdmin
      .from('ai_credit_transactions')
      .select('id, amount, balance_after, type, description, reference_id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);

    if (txErr) {
      console.warn('[AI WALLET API] Error fetching transactions:', txErr.message);
    }

    return NextResponse.json(
      {
        success: true,
        wallet: {
          userId: walletData.user_id,
          balance: walletData.balance ?? 0,
          lifetimePurchased: walletData.lifetime_purchased ?? 0,
          lifetimeUsed: walletData.lifetime_used ?? 0,
          updatedAt: walletData.updated_at,
        },
        transactions: transactions || [],
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    console.error('[AI WALLET API ERROR]:', err.message || err);
    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
