import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import {
  DEFAULT_SUPABASE_URL,
  decryptGatewaySecrets,
  encryptGatewaySecrets,
  formatGatewayForAdmin,
  resolveGatewayCredentials,
  testGatewayConnection,
} from '../../../lib/payment-vault';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ADMIN_EMAILS = new Set([
  'admin@0machine.com',
  'anouarkharbache@gmail.com',
  'cooldelodxf@gmail.com',
  'jocasisto@gmail.com',
  'anwarreal120@gmail.com',
  'admin@cooldelo.com',
  'anouar@cooldelo.com',
  'anouar.kharbache@gmail.com',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROMO_CODE_REGEX = /^[A-Z0-9_-]{3,24}$/;

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error('Server misconfiguration: SUPABASE_SERVICE_ROLE_KEY is missing.');
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function getStripeClient() {
  const apiKey = process.env.STRIPE_SECRET_KEY;
  if (!apiKey) return null;
  return new Stripe(apiKey, {
    apiVersion: '2023-10-16',
  });
}

async function requireAdmin(req) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Missing Bearer access token.' },
        { status: 401 }
      ),
    };
  }

  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch (err) {
    return {
      errorResponse: NextResponse.json({ error: err.message }, { status: 500 }),
    };
  }

  const {
    data: { user },
    error,
  } = await supabaseAdmin.auth.getUser(token);

  if (error || !user?.email) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Invalid or expired session token.' },
        { status: 401 }
      ),
    };
  }

  const normalizedEmail = user.email.toLowerCase().trim();
  if (!ADMIN_EMAILS.has(normalizedEmail)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden: Administrator privileges required.' },
        { status: 403 }
      ),
    };
  }

  return { supabaseAdmin, adminUser: user };
}

export async function GET(req) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin } = auth;

  try {
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const stripe = getStripeClient();

    const [
      authUsersRes,
      settingsRes,
      walletsRes,
      transactionsRes,
      designsRes,
      messagesRes,
      blogsRes,
      eventsRes,
      dbSizeRes,
      stripePromosRes,
      gatewaysRes,
      webhookEventsRes,
    ] = await Promise.all([
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      supabaseAdmin.from('user_settings').select('*'),
      supabaseAdmin.from('ai_wallets').select('*'),
      supabaseAdmin
        .from('ai_credit_transactions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(120),
      supabaseAdmin
        .from('designs')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('blogs')
        .select('*')
        .order('published_at', { ascending: false }),
      supabaseAdmin
        .from('analytics_events')
        .select('*')
        .gte('created_at', ninetyDaysAgo)
        .order('created_at', { ascending: false })
        .limit(2500),
      supabaseAdmin.rpc('get_db_size'),
      stripe
        ? stripe.promotionCodes
            .list({ limit: 50, expand: ['data.coupon'] })
            .catch((err) => ({ data: [], stripeError: err.message }))
        : Promise.resolve({ data: [], stripeError: 'STRIPE_SECRET_KEY not configured' }),
      supabaseAdmin.from('payment_gateways').select('*').order('sort_order', { ascending: true }),
      supabaseAdmin
        .from('payment_webhook_events')
        .select('*')
        .order('processed_at', { ascending: false })
        .limit(25),
    ]);

    const authUsers = authUsersRes?.data?.users || [];
    const settingsList = settingsRes?.data || [];
    const walletsList = walletsRes?.data || [];
    const rawTransactions = transactionsRes?.data || [];

    const settingsByUser = new Map(settingsList.map((s) => [s.user_id, s]));
    const walletsByUser = new Map(walletsList.map((w) => [w.user_id, w]));
    const emailByUser = new Map(authUsers.map((u) => [u.id, u.email || '']));

    const mergedUsers = authUsers.map((u) => {
      const s = settingsByUser.get(u.id);
      const w = walletsByUser.get(u.id);
      const plan = s?.plan || 'free';
      const status = s?.subscription_status || (plan === 'pro' || plan === 'starter' ? 'active' : 'free');

      return {
        user_id: u.id,
        email: u.email || '',
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at || null,
        email_confirmed_at: u.email_confirmed_at || null,
        updated_at: s?.updated_at || u.last_sign_in_at || u.created_at,
        plan,
        subscription_status: status,
        subscription_price_id: s?.subscription_price_id || null,
        billing_cycle: s?.billing_cycle || null,
        stripe_customer_id: s?.stripe_customer_id || null,
        stripe_subscription_id: s?.stripe_subscription_id || null,
        current_period_end: s?.current_period_end || null,
        cancel_at_period_end: Boolean(s?.cancel_at_period_end),
        ai_balance: w?.balance ?? 0,
        ai_lifetime_purchased: w?.lifetime_purchased ?? 0,
        ai_lifetime_used: w?.lifetime_used ?? 0,
        ai_updated_at: w?.updated_at || null,
      };
    });

    // Include any user_settings row that might not have been in page 1 of authUsers
    const seenIds = new Set(mergedUsers.map((u) => u.user_id));
    for (const s of settingsList) {
      if (!seenIds.has(s.user_id)) {
        const w = walletsByUser.get(s.user_id);
        mergedUsers.push({
          user_id: s.user_id,
          email: emailByUser.get(s.user_id) || s.user_id,
          created_at: s.updated_at,
          last_sign_in_at: null,
          email_confirmed_at: null,
          updated_at: s.updated_at,
          plan: s.plan || 'free',
          subscription_status: s.subscription_status || 'free',
          subscription_price_id: s.subscription_price_id || null,
          billing_cycle: s.billing_cycle || null,
          stripe_customer_id: s.stripe_customer_id || null,
          stripe_subscription_id: s.stripe_subscription_id || null,
          current_period_end: s.current_period_end || null,
          cancel_at_period_end: Boolean(s.cancel_at_period_end),
          ai_balance: w?.balance ?? 0,
          ai_lifetime_purchased: w?.lifetime_purchased ?? 0,
          ai_lifetime_used: w?.lifetime_used ?? 0,
          ai_updated_at: w?.updated_at || null,
        });
      }
    }

    mergedUsers.sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );

    const aiTransactions = rawTransactions.map((tx) => ({
      ...tx,
      user_email: emailByUser.get(tx.user_id) || tx.user_id,
    }));

    const aiSummary = {
      totalBalance: walletsList.reduce((sum, w) => sum + (Number(w.balance) || 0), 0),
      totalPurchased: walletsList.reduce((sum, w) => sum + (Number(w.lifetime_purchased) || 0), 0),
      totalUsed: walletsList.reduce((sum, w) => sum + (Number(w.lifetime_used) || 0), 0),
      activeWallets: walletsList.length,
    };

    const stripePromos = (stripePromosRes?.data || []).map((p) => ({
      id: p.id,
      code: p.code,
      active: Boolean(p.active),
      times_redeemed: p.times_redeemed || 0,
      max_redemptions: p.max_redemptions || null,
      expires_at: p.expires_at ? new Date(p.expires_at * 1000).toISOString() : null,
      created_at: p.created ? new Date(p.created * 1000).toISOString() : null,
      coupon_id: p.coupon?.id || null,
      coupon_name: p.coupon?.name || null,
      percent_off: p.coupon?.percent_off ?? null,
      amount_off: p.coupon?.amount_off ? p.coupon.amount_off / 100 : null,
      currency: (p.coupon?.currency || 'usd').toUpperCase(),
      duration: p.coupon?.duration || 'once',
      duration_in_months: p.coupon?.duration_in_months || null,
    }));

    const dbRow = Array.isArray(dbSizeRes?.data) && dbSizeRes.data.length > 0 ? dbSizeRes.data[0] : null;

    const paymentGateways = (gatewaysRes?.data || []).map(formatGatewayForAdmin);

    return NextResponse.json({
      ok: true,
      users: mergedUsers,
      aiSummary,
      aiTransactions,
      stripePromos,
      stripeError: stripePromosRes?.stripeError || null,
      paymentGateways,
      webhookEvents: webhookEventsRes?.data || [],
      designs: designsRes?.data || [],
      messages: messagesRes?.data || [],
      blogs: blogsRes?.data || [],
      analyticsEvents: eventsRes?.data || [],
      dbStats: {
        dbSize: dbRow?.db_size_bytes || 0,
        tableSizes: dbRow?.table_sizes || {},
      },
    });
  } catch (err) {
    console.error('[ADMIN CONSOLE GET ERROR]', err);
    return NextResponse.json(
      { error: err.message || 'Failed to load Admin Console data.' },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin, adminUser } = auth;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { action } = body || {};

  try {
    // 1. GIFT AI CREDITS
    if (action === 'gift_credits') {
      const { userId, credits, note } = body;
      const parsedCredits = Number(credits);

      if (!userId || !UUID_REGEX.test(userId)) {
        return NextResponse.json({ error: 'Valid user UUID is required.' }, { status: 400 });
      }
      if (!Number.isInteger(parsedCredits) || parsedCredits < 1 || parsedCredits > 10000) {
        return NextResponse.json(
          { error: 'Credits must be a positive integer between 1 and 10,000.' },
          { status: 400 }
        );
      }

      const cleanNote = (note || '').trim().slice(0, 140);
      const description =
        cleanNote || `Admin Gift (+${parsedCredits} credits by ${adminUser.email})`;

      const { data, error } = await supabaseAdmin.rpc('add_ai_credits', {
        p_user_id: userId,
        p_credits: parsedCredits,
        p_reference_id: `admin_gift_${Date.now()}`,
        p_description: description,
      });

      if (error) throw error;
      return NextResponse.json({ ok: true, result: data });
    }

    // 2. MANUAL SUBSCRIPTION PLAN OVERRIDE
    if (action === 'override_plan') {
      const { userId, plan, status, durationDays } = body;
      const validPlans = new Set(['free', 'starter', 'pro']);
      const validStatuses = new Set(['free', 'active', 'trialing', 'cancelled']);

      if (!userId || !UUID_REGEX.test(userId)) {
        return NextResponse.json({ error: 'Valid user UUID is required.' }, { status: 400 });
      }
      if (!validPlans.has(plan)) {
        return NextResponse.json({ error: 'Invalid plan tier.' }, { status: 400 });
      }

      const normalizedStatus =
        plan === 'free' ? 'free' : validStatuses.has(status) ? status : 'active';

      let periodEnd = null;
      if (plan !== 'free' && durationDays && Number(durationDays) > 0) {
        const days = Math.min(3650, Math.max(1, Number(durationDays)));
        periodEnd = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      }

      const { error } = await supabaseAdmin.from('user_settings').upsert(
        {
          user_id: userId,
          plan,
          subscription_status: normalizedStatus,
          current_period_end: periodEnd,
          cancel_at_period_end: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // 3. CREATE STRIPE PROMO CODE
    if (action === 'create_promo') {
      const stripe = getStripeClient();
      if (!stripe) {
        return NextResponse.json(
          { error: 'STRIPE_SECRET_KEY is not configured on the server.' },
          { status: 500 }
        );
      }

      const cleanCode = String(body.code || '')
        .toUpperCase()
        .trim();
      if (!PROMO_CODE_REGEX.test(cleanCode)) {
        return NextResponse.json(
          { error: 'Promo code must be 3–24 uppercase letters, numbers, hyphens, or underscores.' },
          { status: 400 }
        );
      }

      const discountType = body.discountType === 'amount' ? 'amount' : 'percent';
      const duration = ['once', 'repeating', 'forever'].includes(body.duration)
        ? body.duration
        : 'once';

      const couponParams = {
        name: `${cleanCode} Discount`,
        duration,
      };

      if (discountType === 'percent') {
        const pct = Number(body.percentOff);
        if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
          return NextResponse.json(
            { error: 'Percent off must be between 1% and 100%.' },
            { status: 400 }
          );
        }
        couponParams.percent_off = pct;
      } else {
        const usd = Number(body.amountOffUsd);
        if (!Number.isFinite(usd) || usd < 1 || usd > 500) {
          return NextResponse.json(
            { error: 'Amount off must be between $1 and $500.' },
            { status: 400 }
          );
        }
        couponParams.amount_off = Math.round(usd * 100);
        couponParams.currency = 'usd';
      }

      if (duration === 'repeating') {
        const months = Number(body.durationInMonths) || 3;
        couponParams.duration_in_months = Math.min(24, Math.max(1, Math.round(months)));
      }

      const coupon = await stripe.coupons.create(couponParams);

      const promoParams = {
        coupon: coupon.id,
        code: cleanCode,
      };

      if (body.maxRedemptions && Number(body.maxRedemptions) >= 1) {
        promoParams.max_redemptions = Math.min(100000, Math.round(Number(body.maxRedemptions)));
      }

      const promoCode = await stripe.promotionCodes.create(promoParams);
      return NextResponse.json({ ok: true, promoId: promoCode.id, code: promoCode.code });
    }

    // 4. TOGGLE STRIPE PROMO CODE ACTIVE/INACTIVE
    if (action === 'toggle_promo') {
      const stripe = getStripeClient();
      if (!stripe) {
        return NextResponse.json(
          { error: 'STRIPE_SECRET_KEY is not configured on the server.' },
          { status: 500 }
        );
      }

      const { promoId, active } = body;
      if (!promoId || typeof promoId !== 'string' || !promoId.startsWith('promo_')) {
        return NextResponse.json({ error: 'Valid Stripe promoId is required.' }, { status: 400 });
      }

      await stripe.promotionCodes.update(promoId, { active: Boolean(active) });
      return NextResponse.json({ ok: true });
    }

    // 5. CREATE DESIGN ASSET
    if (action === 'create_design') {
      const { title, category, file_type, file_url, thumbnail_url, tags } = body;
      if (!title || !file_url) {
        return NextResponse.json({ error: 'Title and file_url are required.' }, { status: 400 });
      }
      const normalizedTags = Array.isArray(tags)
        ? tags.map((t) => String(t).trim()).filter(Boolean)
        : String(tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);

      const { error } = await supabaseAdmin.from('designs').insert([
        {
          title: String(title).trim(),
          category: String(category || 'General').trim(),
          file_type: String(file_type || 'zip').trim(),
          file_url: String(file_url).trim(),
          thumbnail_url: thumbnail_url ? String(thumbnail_url).trim() : null,
          tags: normalizedTags,
          downloads_count: 0,
        },
      ]);

      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // 6. UPDATE DESIGN ASSET (EDIT + FREE/PRO TAG TOGGLE)
    if (action === 'update_design') {
      const { id, title, category, file_type, file_url, thumbnail_url, tags } = body;
      if (!id || !title || !file_url) {
        return NextResponse.json(
          { error: 'Design id, title, and file_url are required.' },
          { status: 400 }
        );
      }
      const normalizedTags = Array.isArray(tags)
        ? Array.from(new Set(tags.map((t) => String(t).trim()).filter(Boolean)))
        : Array.from(
            new Set(
              String(tags || '')
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
            )
          );

      const { error } = await supabaseAdmin
        .from('designs')
        .update({
          title: String(title).trim(),
          category: String(category || 'General').trim(),
          file_type: String(file_type || 'zip').trim(),
          file_url: String(file_url).trim(),
          thumbnail_url: thumbnail_url ? String(thumbnail_url).trim() : null,
          tags: normalizedTags,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // 7. DELETE DESIGN ASSET
    if (action === 'delete_design') {
      const { id } = body;
      if (!id) {
        return NextResponse.json({ error: 'Design id is required.' }, { status: 400 });
      }
      const { error } = await supabaseAdmin.from('designs').delete().eq('id', id);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // 8. BULK IMPORT DESIGNS (JSON / CSV PARSED ROWS)
    if (action === 'bulk_import_designs') {
      const { items } = body;
      if (!Array.isArray(items) || items.length === 0 || items.length > 200) {
        return NextResponse.json(
          { error: 'Provide between 1 and 200 design items per bulk import.' },
          { status: 400 }
        );
      }

      const rows = items
        .filter((item) => item && item.title && item.file_url)
        .map((item) => ({
          title: String(item.title).trim(),
          category: String(item.category || 'General').trim(),
          file_type: String(item.file_type || 'zip').trim(),
          file_url: String(item.file_url).trim(),
          thumbnail_url: item.thumbnail_url ? String(item.thumbnail_url).trim() : null,
          tags: Array.isArray(item.tags)
            ? item.tags.map((t) => String(t).trim()).filter(Boolean)
            : String(item.tags || '')
                .split(/[;|,]/)
                .map((t) => t.trim())
                .filter(Boolean),
          downloads_count: 0,
        }));

      if (rows.length === 0) {
        return NextResponse.json(
          { error: 'No valid rows with title and file_url found.' },
          { status: 400 }
        );
      }

      const { error } = await supabaseAdmin.from('designs').insert(rows);
      if (error) throw error;
      return NextResponse.json({ ok: true, importedCount: rows.length });
    }

    // 9. SAVE PAYMENT GATEWAY CONFIGURATION (AES-256-GCM ENCRYPTED SECRETS)
    if (action === 'save_gateway') {
      const { gatewayId, mode, enabled, publicConfig = {}, secrets = {} } = body;
      const allowedGateways = new Set(['stripe', 'paypal', 'nowpayments', 'razorpay']);
      if (!allowedGateways.has(gatewayId)) {
        return NextResponse.json({ error: 'Invalid payment gateway ID.' }, { status: 400 });
      }

      const { data: existing, error: fetchErr } = await supabaseAdmin
        .from('payment_gateways')
        .select('*')
        .eq('id', gatewayId)
        .maybeSingle();

      if (fetchErr || !existing) {
        return NextResponse.json({ error: 'Payment gateway record not found.' }, { status: 404 });
      }

      const nextMode = mode === 'sandbox' ? 'sandbox' : 'live';
      const mergedPublic = {
        ...(existing.public_config || {}),
      };
      for (const [k, v] of Object.entries(publicConfig || {})) {
        if (typeof v === 'string') {
          mergedPublic[k] = v.trim();
        }
      }

      const existingSecrets = decryptGatewaySecrets(existing.encrypted_secrets);
      const mergedSecrets = { ...existingSecrets };
      for (const [k, v] of Object.entries(secrets || {})) {
        if (typeof v === 'string' && v.trim() !== '') {
          mergedSecrets[k] = v.trim();
        }
      }

      const nextEncrypted = encryptGatewaySecrets(mergedSecrets);
      const nextEnabled = enabled !== undefined ? Boolean(enabled) : Boolean(existing.enabled);

      const candidateRow = {
        ...existing,
        mode: nextMode,
        enabled: nextEnabled,
        public_config: mergedPublic,
        encrypted_secrets: nextEncrypted,
      };

      if (nextEnabled && !resolveGatewayCredentials(candidateRow).isConfigured) {
        return NextResponse.json(
          {
            error: `Enter required API credentials for ${existing.display_name} before enabling it at checkout.`,
          },
          { status: 400 }
        );
      }

      const { error: updErr } = await supabaseAdmin
        .from('payment_gateways')
        .update({
          mode: nextMode,
          enabled: nextEnabled,
          public_config: mergedPublic,
          encrypted_secrets: nextEncrypted,
          updated_at: new Date().toISOString(),
        })
        .eq('id', gatewayId);

      if (updErr) throw updErr;
      return NextResponse.json({ ok: true, gateway: formatGatewayForAdmin(candidateRow) });
    }

    // 10. TOGGLE PAYMENT GATEWAY ENABLED / DISABLED
    if (action === 'toggle_gateway') {
      const { gatewayId, enabled } = body;
      const allowedGateways = new Set(['stripe', 'paypal', 'nowpayments', 'razorpay']);
      if (!allowedGateways.has(gatewayId)) {
        return NextResponse.json({ error: 'Invalid payment gateway ID.' }, { status: 400 });
      }

      const { data: existing, error: fetchErr } = await supabaseAdmin
        .from('payment_gateways')
        .select('*')
        .eq('id', gatewayId)
        .maybeSingle();

      if (fetchErr || !existing) {
        return NextResponse.json({ error: 'Payment gateway record not found.' }, { status: 404 });
      }

      const nextEnabled = Boolean(enabled);
      if (nextEnabled && !resolveGatewayCredentials(existing).isConfigured) {
        return NextResponse.json(
          {
            error: `Configure API credentials for ${existing.display_name} first before activating it.`,
          },
          { status: 400 }
        );
      }

      const { error: updErr } = await supabaseAdmin
        .from('payment_gateways')
        .update({
          enabled: nextEnabled,
          updated_at: new Date().toISOString(),
        })
        .eq('id', gatewayId);

      if (updErr) throw updErr;
      return NextResponse.json({ ok: true });
    }

    // 11. TEST LIVE PAYMENT GATEWAY API CONNECTION
    if (action === 'test_gateway') {
      const { gatewayId } = body;
      const { data: existing, error: fetchErr } = await supabaseAdmin
        .from('payment_gateways')
        .select('*')
        .eq('id', gatewayId)
        .maybeSingle();

      if (fetchErr || !existing) {
        return NextResponse.json({ error: 'Payment gateway record not found.' }, { status: 404 });
      }

      const testRes = await testGatewayConnection(existing);
      return NextResponse.json(testRes);
    }

    return NextResponse.json({ error: `Unknown admin action: ${action}` }, { status: 400 });
  } catch (err) {
    console.error(`[ADMIN CONSOLE POST ERROR: ${action}]`, err);
    return NextResponse.json(
      { error: err.message || 'Admin mutation failed.' },
      { status: 500 }
    );
  }
}
