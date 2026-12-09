import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '../../lib/payment-vault';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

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
    supabaseAdmin = getSupabaseAdminClient();
  } catch (configErr) {
    console.error('[AI WALLET CONFIG ERROR]:', configErr.message);
    return NextResponse.json(
      { error: 'Server configuration error.' },
      { status: 500, headers: corsHeaders }
    );
  }

  try {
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

    const userId = authData.user.id;
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get('pageSize') || '20', 10) || 20)
    );
    const referenceId = (searchParams.get('referenceId') || '').trim();

    // 1. Fetch or initialize wallet atomically for verified user
    const { data: walletData, error: walletErr } = await supabaseAdmin.rpc(
      'get_or_create_ai_wallet',
      {
        p_user_id: userId,
      }
    );

    if (walletErr) {
      console.error('[AI WALLET API] Error fetching wallet:', walletErr.message);
      return NextResponse.json(
        { error: 'Failed to retrieve AI wallet.' },
        { status: 500, headers: corsHeaders }
      );
    }

    // 2. Optional single-generation status lookup for client 409/reload recovery
    let generation = null;
    if (referenceId && referenceId.length <= 248) {
      const { data: genRow } = await supabaseAdmin
        .from('ai_generation_logs')
        .select(
          'reference_id, status, failure_mode, credits_debited, lease_until, result_svg, result_image_url, result_hash, completed_at, updated_at'
        )
        .eq('user_id', userId)
        .eq('reference_id', referenceId)
        .maybeSingle();

      if (genRow) {
        generation = genRow;
      }
    }

    // 3. Fetch paginated credit ledger transactions with deterministic tie-breaker ordering
    const fromIdx = (page - 1) * pageSize;
    const toIdx = fromIdx + pageSize - 1;

    const {
      data: transactions,
      count: totalTransactions,
      error: txErr,
    } = await supabaseAdmin
      .from('ai_credit_transactions')
      .select('id, amount, balance_after, type, description, reference_id, created_at', {
        count: 'exact',
      })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(fromIdx, toIdx);

    if (txErr) {
      console.warn('[AI WALLET API] Error fetching transactions:', txErr.message);
    }

    const total = totalTransactions ?? (transactions ? transactions.length : 0);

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
        generation,
        transactions: transactions || [],
        pagination: {
          page,
          pageSize,
          totalCount: total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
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
