import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  decryptGatewaySecrets,
  encryptGatewaySecrets,
  formatGatewayForAdmin,
  getSupabaseAdminClient,
  resolveGatewayCredentials,
  resolveStripeClientAndCredentials,
  testGatewayConnection,
} from '../../../lib/payment-vault';
import { runStaleAiGenerationSweep } from '../../internal/ai-credit-recovery/route';
import {
  getFullRecraftMonitorSnapshot,
  maybeSendRecraftLowBalanceAlert,
} from '../../../lib/recraft-monitor';
import {
  isPushoverConfigured,
  sendSaleChaChingPush,
} from '../../../lib/pushover-alerts';
import {
  isBarkConfigured,
  sendSaleChaChingBark,
} from '../../../lib/bark-alerts';
import {
  canRunConsoleAction,
  requireAdminAccess,
} from '../../../lib/admin-auth';
import {
  sanitizeBlogHtml,
  sanitizeBlogSlug,
} from '../../../lib/admin-agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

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
const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9._:-]{8,128}$/;

// Short 15-second in-memory cache for multi-page merged auth directory so rapid page/filter clicks do not re-loop GoTrue
let _mergedUsersCache = {
  expiresAt: 0,
  users: null,
  emailByUser: null,
};

export function invalidateAdminMergedUsersCache() {
  _mergedUsersCache = { expiresAt: 0, users: null, emailByUser: null };
}

function clampPage(raw) {
  const n = parseInt(String(raw || '1'), 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function clampPageSize(raw, fallback = 50, max = 100) {
  const n = parseInt(String(raw || String(fallback)), 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(max, n);
}

function sanitizeSearchTerm(raw) {
  return String(raw || '')
    .trim()
    .replace(/[%_(),'"\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function computeUserMRR(user) {
  if (!user) return 0;
  const isPaidActive =
    user.subscription_status === 'active' ||
    (user.plan === 'pro' &&
      user.subscription_status !== 'trialing' &&
      user.subscription_status !== 'free' &&
      user.subscription_status !== 'cancelled' &&
      user.subscription_status !== 'canceled') ||
    (user.plan === 'starter' && user.subscription_status === 'active');
  if (!isPaidActive) return 0;
  if (
    user.subscription_price_id === 'price_1TuaQVGNkz6GTxuMi59lGKB5' ||
    user.plan === 'industrial'
  ) {
    return 69;
  }
  if (
    user.subscription_price_id === 'price_1TAtn4GNkz6GTxuMwTn9DjU3' ||
    user.subscription_price_id === 'price_1U0sHpGNkz6GTxuMMsaB6NUp' ||
    user.plan === 'starter' ||
    user.plan === 'hobbyist'
  ) {
    return 9;
  }
  return 19;
}

async function requireAdmin(req) {
  return requireAdminAccess(req);
}

async function fetchAllRowsPaged(supabaseAdmin, table, selectCols, orderCol = 'user_id') {
  const chunkSize = 1000;
  const maxPages = 50;
  const all = [];

  for (let p = 0; p < maxPages; p += 1) {
    const from = p * chunkSize;
    const to = from + chunkSize - 1;
    const { data, error } = await supabaseAdmin
      .from(table)
      .select(selectCols)
      .order(orderCol, { ascending: true })
      .range(from, to);

    if (error) throw error;
    const rows = data || [];
    all.push(...rows);
    if (rows.length < chunkSize) break;
  }

  return all;
}

async function fetchAllAuthUsersPaged(supabaseAdmin) {
  const perPage = 1000;
  const maxPages = 50;
  const all = [];

  for (let page = 1; page <= maxPages; page += 1) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const batch = data?.users || [];
    all.push(...batch);
    if (batch.length < perPage) break;
  }

  return all;
}

async function getMergedUsersDirectory(supabaseAdmin, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && _mergedUsersCache.users && _mergedUsersCache.expiresAt > now) {
    return {
      users: _mergedUsersCache.users,
      emailByUser: _mergedUsersCache.emailByUser,
    };
  }

  const [authUsers, settingsList, walletsList] = await Promise.all([
    fetchAllAuthUsersPaged(supabaseAdmin),
    fetchAllRowsPaged(
      supabaseAdmin,
      'user_settings',
      'user_id, plan, subscription_status, subscription_price_id, billing_cycle, stripe_customer_id, stripe_subscription_id, current_period_end, cancel_at_period_end, updated_at',
      'user_id'
    ),
    fetchAllRowsPaged(
      supabaseAdmin,
      'ai_wallets',
      'user_id, balance, lifetime_purchased, lifetime_used, updated_at',
      'user_id'
    ),
  ]);

  const settingsByUser = new Map(settingsList.map((s) => [s.user_id, s]));
  const walletsByUser = new Map(walletsList.map((w) => [w.user_id, w]));
  const emailByUser = new Map(authUsers.map((u) => [u.id, u.email || '']));

  const mergedUsers = authUsers.map((u) => {
    const s = settingsByUser.get(u.id);
    const w = walletsByUser.get(u.id);
    const plan = s?.plan || 'free';
    const status =
      s?.subscription_status || (plan === 'pro' || plan === 'starter' ? 'active' : 'free');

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

  // Deterministic ordering: (created_at DESC, user_id DESC) prevents duplicate/skipped rows across pages
  mergedUsers.sort((a, b) => {
    const tDiff =
      new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    if (tDiff !== 0) return tDiff;
    return String(b.user_id || '').localeCompare(String(a.user_id || ''));
  });

  _mergedUsersCache = {
    expiresAt: Date.now() + 15000,
    users: mergedUsers,
    emailByUser,
  };

  return { users: mergedUsers, emailByUser };
}

function filterMergedUsers(allUsers, { plan = 'all', search = '' } = {}) {
  let filtered = allUsers;

  if (plan === 'free') {
    filtered = filtered.filter(
      (u) =>
        (u.plan || 'free') === 'free' &&
        u.subscription_status !== 'active' &&
        u.subscription_status !== 'trialing'
    );
  } else if (plan === 'starter') {
    filtered = filtered.filter((u) => u.plan === 'starter');
  } else if (plan === 'pro') {
    filtered = filtered.filter((u) => u.plan === 'pro' || u.subscription_status === 'active');
  } else if (plan === 'trialing') {
    filtered = filtered.filter((u) => u.subscription_status === 'trialing');
  }

  const q = String(search || '')
    .trim()
    .toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (u) =>
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.user_id && u.user_id.toLowerCase().includes(q)) ||
        (u.stripe_customer_id && u.stripe_customer_id.toLowerCase().includes(q)) ||
        (u.plan && u.plan.toLowerCase().includes(q))
    );
  }

  return filtered;
}

function computeUsersGlobalSummary(allUsers) {
  let freeUsersCount = 0;
  let proUsersCount = 0;
  let activeSubsCount = 0;
  let currentMRR = 0;

  for (const u of allUsers) {
    const isActiveSub =
      u.subscription_status === 'active' || u.subscription_status === 'trialing';
    if (isActiveSub) activeSubsCount += 1;
    if (isActiveSub || u.plan === 'pro') proUsersCount += 1;
    if (!isActiveSub && u.plan !== 'pro' && u.plan !== 'starter') freeUsersCount += 1;
    currentMRR += computeUserMRR(u);
  }

  return {
    totalUsers: allUsers.length,
    freeUsersCount,
    proUsersCount,
    activeSubsCount,
    currentMRR,
  };
}

async function fetchPaginatedDesigns(supabaseAdmin, { page = 1, pageSize = 50, category = 'all', search = '' } = {}) {
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabaseAdmin
    .from('designs')
    .select('*', { count: 'exact' });

  if (category === '__free__') {
    query = query.contains('tags', ['free']);
  } else if (category && category !== 'all') {
    query = query.eq('category', category);
  }

  const cleanQ = sanitizeSearchTerm(search);
  if (cleanQ) {
    query = query.or(`title.ilike.%${cleanQ}%,category.ilike.%${cleanQ}%`);
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  if (error) throw error;
  const totalCount = count ?? (data ? data.length : 0);

  return {
    items: data || [],
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    },
  };
}

async function fetchPaginatedMessages(supabaseAdmin, { page = 1, pageSize = 25, status = 'all' } = {}) {
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabaseAdmin.from('contact_messages').select('*', { count: 'exact' });
  if (status === 'unread' || status === 'read') {
    query = query.eq('status', status);
  }

  const [{ data, count, error }, unreadRes] = await Promise.all([
    query
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to),
    supabaseAdmin
      .from('contact_messages')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'unread'),
  ]);

  if (error) throw error;
  const totalCount = count ?? (data ? data.length : 0);

  return {
    items: data || [],
    unreadCount: unreadRes?.count ?? 0,
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    },
  };
}

async function fetchPaginatedTransactions(supabaseAdmin, emailByUser, { page = 1, pageSize = 30 } = {}) {
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await supabaseAdmin
    .from('ai_credit_transactions')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  if (error) throw error;
  const totalCount = count ?? (data ? data.length : 0);

  const items = (data || []).map((tx) => ({
    ...tx,
    user_email: emailByUser?.get(tx.user_id) || tx.user_id,
  }));

  return {
    items,
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    },
  };
}

async function fetchPaginatedBlogs(supabaseAdmin, { page = 1, pageSize = 25 } = {}) {
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  // Omit heavy article `content` column on directory listing
  const { data, count, error } = await supabaseAdmin
    .from('blogs')
    .select('id, title, slug, excerpt, cover_image, author, published_at', { count: 'exact' })
    .order('published_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  if (error) throw error;
  const totalCount = count ?? (data ? data.length : 0);

  return {
    items: data || [],
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    },
  };
}

async function computeExactAiSummary(supabaseAdmin, allUsersFallback = null) {
  try {
    const { data: rpcSummary, error: rpcErr } = await supabaseAdmin.rpc(
      'get_admin_ai_wallet_summary'
    );
    if (!rpcErr && rpcSummary && typeof rpcSummary === 'object') {
      return {
        totalBalance: Number(rpcSummary.totalBalance) || 0,
        totalPurchased: Number(rpcSummary.totalPurchased) || 0,
        totalUsed: Number(rpcSummary.totalUsed) || 0,
        activeWallets: Number(rpcSummary.activeWallets) || 0,
        manualReviewCount: Number(rpcSummary.manualReviewCount) || 0,
        inflightDebitedCount: Number(rpcSummary.inflightDebitedCount) || 0,
      };
    }
  } catch {
    // Fallback if Phase 2A RPC has not yet been applied
  }

  const [walletsList, manualReviewRes, inflightRes] = await Promise.all([
    allUsersFallback
      ? Promise.resolve(null)
      : fetchAllRowsPaged(
          supabaseAdmin,
          'ai_wallets',
          'user_id, balance, lifetime_purchased, lifetime_used',
          'user_id'
        ),
    supabaseAdmin
      .from('ai_generation_logs')
      .select('reference_id', { count: 'exact', head: true })
      .eq('status', 'manual_review'),
    supabaseAdmin
      .from('ai_generation_logs')
      .select('reference_id', { count: 'exact', head: true })
      .eq('status', 'debited'),
  ]);

  if (walletsList) {
    return {
      totalBalance: walletsList.reduce((sum, w) => sum + (Number(w.balance) || 0), 0),
      totalPurchased: walletsList.reduce((sum, w) => sum + (Number(w.lifetime_purchased) || 0), 0),
      totalUsed: walletsList.reduce((sum, w) => sum + (Number(w.lifetime_used) || 0), 0),
      activeWallets: walletsList.length,
      manualReviewCount: manualReviewRes?.count ?? 0,
      inflightDebitedCount: inflightRes?.count ?? 0,
    };
  }

  const usersWithWallet = (allUsersFallback || []).filter((u) => u.ai_updated_at !== null);
  return {
    totalBalance: (allUsersFallback || []).reduce((s, u) => s + (Number(u.ai_balance) || 0), 0),
    totalPurchased: (allUsersFallback || []).reduce(
      (s, u) => s + (Number(u.ai_lifetime_purchased) || 0),
      0
    ),
    totalUsed: (allUsersFallback || []).reduce((s, u) => s + (Number(u.ai_lifetime_used) || 0), 0),
    activeWallets: usersWithWallet.length,
    manualReviewCount: manualReviewRes?.count ?? 0,
    inflightDebitedCount: inflightRes?.count ?? 0,
  };
}

export async function GET(req) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin, adminUser, access } = auth;
  const canSeeTab = (tabId) => Array.isArray(access?.allowedTabs) && access.allowedTabs.includes(tabId);
  const isFullAdmin = access?.role !== 'staff';

  const { searchParams } = new URL(req.url);
  const section = (searchParams.get('section') || 'bootstrap').trim();
  const page = clampPage(searchParams.get('page'));

  try {
    // Targeted Server-Paginated Resource Endpoints (Fast Tab/Page Navigation)
    if (section === 'users') {
      if (!canSeeTab('subscriptions')) {
        return NextResponse.json({ error: 'Forbidden: Missing permission for subscriptions.' }, { status: 403 });
      }
      const pageSize = clampPageSize(searchParams.get('pageSize'), 50, 100);
      const plan = searchParams.get('plan') || 'all';
      const search = searchParams.get('search') || '';
      const { users: allUsers } = await getMergedUsersDirectory(supabaseAdmin);
      const filtered = filterMergedUsers(allUsers, { plan, search });
      const from = (page - 1) * pageSize;
      const pagedUsers = filtered.slice(from, from + pageSize);

      return NextResponse.json({
        ok: true,
        users: pagedUsers,
        usersSummary: computeUsersGlobalSummary(allUsers),
        pagination: {
          page,
          pageSize,
          totalCount: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
        },
      });
    }

    if (section === 'users_export') {
      if (!canSeeTab('subscriptions')) {
        return NextResponse.json({ error: 'Forbidden: Missing permission for subscriptions.' }, { status: 403 });
      }
      const plan = searchParams.get('plan') || 'all';
      const search = searchParams.get('search') || '';
      const { users: allUsers } = await getMergedUsersDirectory(supabaseAdmin);
      const filtered = filterMergedUsers(allUsers, { plan, search });
      return NextResponse.json({
        ok: true,
        users: filtered,
        totalCount: filtered.length,
      });
    }

    if (section === 'designs') {
      if (!canSeeTab('designs')) {
        return NextResponse.json({ error: 'Forbidden: Missing permission for designs.' }, { status: 403 });
      }
      const pageSize = clampPageSize(searchParams.get('pageSize'), 50, 100);
      const category = searchParams.get('category') || 'all';
      const search = searchParams.get('search') || '';
      const result = await fetchPaginatedDesigns(supabaseAdmin, {
        page,
        pageSize,
        category,
        search,
      });
      return NextResponse.json({
        ok: true,
        designs: result.items,
        pagination: result.pagination,
      });
    }

    if (section === 'messages') {
      if (!canSeeTab('messages')) {
        return NextResponse.json({ error: 'Forbidden: Missing permission for messages.' }, { status: 403 });
      }
      const pageSize = clampPageSize(searchParams.get('pageSize'), 25, 100);
      const status = searchParams.get('status') || 'all';
      const result = await fetchPaginatedMessages(supabaseAdmin, { page, pageSize, status });
      return NextResponse.json({
        ok: true,
        messages: result.items,
        unreadMessagesCount: result.unreadCount,
        pagination: result.pagination,
      });
    }

    if (section === 'transactions') {
      if (!isFullAdmin) {
        return NextResponse.json({ error: 'Forbidden: Full Administrator access required.' }, { status: 403 });
      }
      const pageSize = clampPageSize(searchParams.get('pageSize'), 30, 100);
      const { emailByUser } = await getMergedUsersDirectory(supabaseAdmin);
      const result = await fetchPaginatedTransactions(supabaseAdmin, emailByUser, {
        page,
        pageSize,
      });
      return NextResponse.json({
        ok: true,
        aiTransactions: result.items,
        pagination: result.pagination,
      });
    }

    if (section === 'blogs') {
      if (!canSeeTab('blogs')) {
        return NextResponse.json({ error: 'Forbidden: Missing permission for blogs.' }, { status: 403 });
      }
      const pageSize = clampPageSize(searchParams.get('pageSize'), 25, 100);
      const result = await fetchPaginatedBlogs(supabaseAdmin, { page, pageSize });
      return NextResponse.json({
        ok: true,
        blogs: result.items,
        pagination: result.pagination,
      });
    }

    if (section === 'recraft_usage') {
      if (!isFullAdmin) {
        return NextResponse.json({ error: 'Forbidden: Full Administrator access required.' }, { status: 403 });
      }
      const recraftStatus = await getFullRecraftMonitorSnapshot(supabaseAdmin);
      if (recraftStatus?.needsRecharge && recraftStatus?.ok) {
        void maybeSendRecraftLowBalanceAlert(supabaseAdmin, {
          snapshot: recraftStatus,
          trigger: 'admin_refresh',
        }).catch(() => {});
      }
      return NextResponse.json({
        ok: true,
        recraftStatus,
      });
    }

    // Default Bootstrap Payload (Paginated Page 1 Slices + Exact Global Summaries)
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    let stripe = null;
    try {
      const resolved = await resolveStripeClientAndCredentials(supabaseAdmin);
      stripe = resolved.stripe;
    } catch {
      stripe = null;
    }

    const usersPageSize = clampPageSize(searchParams.get('usersPageSize'), 50, 100);
    const designsPageSize = clampPageSize(searchParams.get('designsPageSize'), 50, 100);

    const [
      mergedDir,
      designsPageRes,
      designCatsRes,
      messagesPageRes,
      blogsPageRes,
      eventsRes,
      dbSizeRes,
      stripePromosRes,
      gatewaysRes,
      webhookEventsRes,
      manualReviewLogsRes,
      recraftStatusRes,
    ] = await Promise.all([
      getMergedUsersDirectory(supabaseAdmin, true),
      fetchPaginatedDesigns(supabaseAdmin, { page: 1, pageSize: designsPageSize }),
      supabaseAdmin.from('designs').select('category').limit(1000),
      fetchPaginatedMessages(supabaseAdmin, { page: 1, pageSize: 25 }),
      fetchPaginatedBlogs(supabaseAdmin, { page: 1, pageSize: 25 }),
      supabaseAdmin
        .from('analytics_events')
        .select('id, event_name, page_path, referrer, session_id, user_id, metadata, created_at')
        .gte('created_at', ninetyDaysAgo)
        .order('created_at', { ascending: false })
        .limit(1000),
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
      supabaseAdmin
        .from('ai_generation_logs')
        .select(
          'reference_id, user_id, status, failure_mode, failure_evidence_code, provider_name, provider_http_status, credits_debited, escalated_at, created_at'
        )
        .in('status', ['manual_review', 'debited'])
        .order('created_at', { ascending: false })
        .limit(25),
      getFullRecraftMonitorSnapshot(supabaseAdmin).catch((err) => ({
        configured: Boolean(process.env.RECRAFT_API_KEY),
        ok: false,
        status: 'empty',
        needsRecharge: false,
        creditsUnits: 0,
        balanceUsd: 0,
        estimatedImagesRemaining: 0,
        error: err?.message || 'Failed to read Recraft balance.',
      })),
    ]);

    if (recraftStatusRes?.needsRecharge && recraftStatusRes?.ok) {
      void maybeSendRecraftLowBalanceAlert(supabaseAdmin, {
        snapshot: recraftStatusRes,
        trigger: 'admin_console_open',
      }).catch(() => {});
    }

    const allUsers = mergedDir.users;
    const emailByUser = mergedDir.emailByUser;

    const [txPageRes, aiSummary] = await Promise.all([
      fetchPaginatedTransactions(supabaseAdmin, emailByUser, { page: 1, pageSize: 30 }),
      computeExactAiSummary(supabaseAdmin, allUsers),
    ]);

    const usersSummary = computeUsersGlobalSummary(allUsers);
    const pagedUsers = allUsers.slice(0, usersPageSize);

    const designCategories = Array.from(
      new Set((designCatsRes?.data || []).map((r) => r.category).filter(Boolean))
    ).sort();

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

    const dbRow =
      Array.isArray(dbSizeRes?.data) && dbSizeRes.data.length > 0 ? dbSizeRes.data[0] : null;
    const paymentGateways = (gatewaysRes?.data || []).map(formatGatewayForAdmin);
    const pendingGenerations = (manualReviewLogsRes?.data || []).map((g) => ({
      ...g,
      user_email: emailByUser.get(g.user_id) || g.user_id,
    }));

    return NextResponse.json({
      ok: true,
      viewer: {
        email: adminUser.email.toLowerCase().trim(),
        role: access.role,
        allowedTabs: access.allowedTabs,
        canManageTeam: Boolean(access.canManageTeam),
      },
      users: canSeeTab('subscriptions') ? pagedUsers : [],
      usersSummary,
      designCategories: canSeeTab('designs') ? designCategories : [],
      aiSummary: isFullAdmin ? aiSummary : { activeWallets: 0, totalBalance: 0, totalPurchased: 0, totalUsed: 0 },
      recraftStatus: isFullAdmin ? recraftStatusRes : null,
      aiTransactions: isFullAdmin ? txPageRes.items : [],
      pendingGenerations: isFullAdmin ? pendingGenerations : [],
      stripePromos: isFullAdmin ? stripePromos : [],
      stripeError: isFullAdmin ? (stripePromosRes?.stripeError || null) : null,
      paymentGateways: isFullAdmin ? paymentGateways : [],
      webhookEvents: isFullAdmin ? (webhookEventsRes?.data || []) : [],
      designs: canSeeTab('designs') ? designsPageRes.items : [],
      messages: canSeeTab('messages') ? messagesPageRes.items : [],
      unreadMessagesCount: canSeeTab('messages') ? messagesPageRes.unreadCount : 0,
      blogs: canSeeTab('blogs') ? blogsPageRes.items : [],
      analyticsEvents:
        canSeeTab('analytics') || canSeeTab('funnel') || canSeeTab('overview')
          ? eventsRes?.data || []
          : [],
      paginations: {
        users: canSeeTab('subscriptions')
          ? {
              page: 1,
              pageSize: usersPageSize,
              totalCount: allUsers.length,
              totalPages: Math.max(1, Math.ceil(allUsers.length / usersPageSize)),
            }
          : { page: 1, pageSize: usersPageSize, totalCount: 0, totalPages: 1 },
        designs: canSeeTab('designs')
          ? designsPageRes.pagination
          : { page: 1, pageSize: designsPageSize, totalCount: 0, totalPages: 1 },
        messages: canSeeTab('messages')
          ? messagesPageRes.pagination
          : { page: 1, pageSize: 25, totalCount: 0, totalPages: 1 },
        transactions: isFullAdmin
          ? txPageRes.pagination
          : { page: 1, pageSize: 30, totalCount: 0, totalPages: 1 },
        blogs: canSeeTab('blogs')
          ? blogsPageRes.pagination
          : { page: 1, pageSize: 25, totalCount: 0, totalPages: 1 },
      },
      dbStats: {
        dbSize: dbRow?.db_size_bytes || 0,
        tableSizes: dbRow?.table_sizes || {},
      },
    });
  } catch (err) {
    console.error('[ADMIN CONSOLE GET ERROR]', err);
    return NextResponse.json(
      { error: 'Failed to load Admin Console data.' },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin, adminUser, access } = auth;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { action } = body || {};

  if (!canRunConsoleAction(access, action)) {
    return NextResponse.json(
      { error: 'Forbidden: Your role does not have permission for this action.' },
      { status: 403 }
    );
  }

  try {
    // 1. GIFT AI CREDITS (Idempotent via optional client nonce)
    if (action === 'gift_credits') {
      const { userId, credits, note, idempotencyKey } = body;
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

      const safeNonce =
        typeof idempotencyKey === 'string' && IDEMPOTENCY_KEY_REGEX.test(idempotencyKey.trim())
          ? idempotencyKey.trim()
          : `${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

      const { data, error } = await supabaseAdmin.rpc('add_ai_credits', {
        p_user_id: userId,
        p_credits: parsedCredits,
        p_reference_id: `admin_gift_${safeNonce}`,
        p_description: description,
      });

      if (error) throw error;
      invalidateAdminMergedUsersCache();
      return NextResponse.json({ ok: true, result: data });
    }

    // 2. MANUAL SUBSCRIPTION PLAN OVERRIDE
    if (action === 'override_plan') {
      const { userId, plan, status, durationDays } = body;
      const validPlans = new Set(['free', 'starter', 'pro']);
      const validStatuses = new Set(['free', 'active', 'trialing', 'cancelled', 'canceled']);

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
      invalidateAdminMergedUsersCache();
      return NextResponse.json({ ok: true });
    }

    // 3. CREATE STRIPE PROMO CODE
    if (action === 'create_promo') {
      let stripe;
      try {
        const resolved = await resolveStripeClientAndCredentials(supabaseAdmin);
        stripe = resolved.stripe;
      } catch (err) {
        return NextResponse.json({ error: 'Failed to process admin request.' }, { status: 500 });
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
      let stripe;
      try {
        const resolved = await resolveStripeClientAndCredentials(supabaseAdmin);
        stripe = resolved.stripe;
      } catch (err) {
        return NextResponse.json({ error: 'Failed to process admin request.' }, { status: 500 });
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

    // 6. UPDATE DESIGN ASSET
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

    // 8. BULK IMPORT DESIGNS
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

    // 9. SAVE PAYMENT GATEWAY CONFIGURATION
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

    // 12. MARK INQUIRY MESSAGE READ / UNREAD (Server-enforced for all 8 admins)
    if (action === 'mark_message_read') {
      const { id, status } = body;
      if (!id || !['read', 'unread'].includes(status)) {
        return NextResponse.json({ error: 'Valid message id and status are required.' }, { status: 400 });
      }
      const { error } = await supabaseAdmin
        .from('contact_messages')
        .update({ status })
        .eq('id', id);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // 13. DELETE INQUIRY MESSAGE (Server-enforced for all 8 admins)
    if (action === 'delete_message') {
      const { id } = body;
      if (!id) {
        return NextResponse.json({ error: 'Valid message id is required.' }, { status: 400 });
      }
      const { error } = await supabaseAdmin.from('contact_messages').delete().eq('id', id);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // 14. PUBLISH BLOG POST (Server-enforced for all 8 admins)
    if (action === 'create_blog') {
      const { title, slug, excerpt, content, cover_image } = body;
      if (!title || !slug || !content) {
        return NextResponse.json(
          { error: 'Blog title, slug, and content are required.' },
          { status: 400 }
        );
      }
      const cleanSlug = sanitizeBlogSlug(slug) || sanitizeBlogSlug(title);
      const safeContent = sanitizeBlogHtml(content);
      if (!cleanSlug || !safeContent) {
        return NextResponse.json(
          { error: 'Valid blog slug and content are required.' },
          { status: 400 }
        );
      }
      const { error } = await supabaseAdmin.from('blogs').insert([
        {
          title: String(title).trim(),
          slug: cleanSlug,
          excerpt: excerpt ? String(excerpt).trim() : null,
          content: safeContent,
          cover_image: cover_image ? String(cover_image).trim() : null,
          author: body.author ? String(body.author).trim().slice(0, 80) : '0Machine Engineering Team',
        },
      ]);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    if (action === 'update_blog') {
      const { id, title, slug, excerpt, content, cover_image } = body;
      if (!id || !title || !slug || !content) {
        return NextResponse.json(
          { error: 'Blog id, title, slug, and content are required.' },
          { status: 400 }
        );
      }
      const cleanSlug = sanitizeBlogSlug(slug) || sanitizeBlogSlug(title);
      const safeContent = sanitizeBlogHtml(content);
      if (!cleanSlug || !safeContent) {
        return NextResponse.json(
          { error: 'Valid blog slug and content are required.' },
          { status: 400 }
        );
      }
      const { error } = await supabaseAdmin
        .from('blogs')
        .update({
          title: String(title).trim(),
          slug: cleanSlug,
          excerpt: excerpt ? String(excerpt).trim() : null,
          content: safeContent,
          cover_image: cover_image ? String(cover_image).trim() : null,
          ...(body.author ? { author: String(body.author).trim().slice(0, 80) } : {}),
        })
        .eq('id', id);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // 15. DELETE BLOG POST (Server-enforced for all 8 admins)
    if (action === 'delete_blog') {
      const { id } = body;
      if (!id) {
        return NextResponse.json({ error: 'Valid blog id is required.' }, { status: 400 });
      }
      const { error } = await supabaseAdmin.from('blogs').delete().eq('id', id);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // 16. RUN STALE AI CREDIT LEASE RECOVERY SWEEP
    if (action === 'run_ai_credit_recovery') {
      const summary = await runStaleAiGenerationSweep(supabaseAdmin, {
        workerId: `admin_${adminUser.email.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 64)}`,
      });
      invalidateAdminMergedUsersCache();
      return NextResponse.json(summary);
    }

    // 17. SEND TEST RECRAFT LOW-BALANCE ALERT EMAIL
    if (action === 'test_recraft_alert') {
      const snapshot = await getFullRecraftMonitorSnapshot(supabaseAdmin);
      const alertRes = await maybeSendRecraftLowBalanceAlert(supabaseAdmin, {
        snapshot,
        force: true,
        trigger: 'admin_test',
      });
      return NextResponse.json({
        ok: true,
        sent: Boolean(alertRes.sent),
        recipient: snapshot.alertRecipient,
        resendId: alertRes.resendId || null,
        error: alertRes.error || null,
        recraftStatus: snapshot,
      });
    }

    // 18. SEND TEST IPHONE CHA-CHING PUSH (BARK + PUSHOVER)
    if (action === 'test_pushover_chaching') {
      const testPayload = {
        amountUsd: 59,
        currency: 'USD',
        productLabel: 'Test Sale (Starter Annual)',
        customerEmail: adminUser.email,
        orderId: `test_${Date.now()}`,
      };
      const [barkRes, pushRes] = await Promise.all([
        sendSaleChaChingBark(testPayload),
        sendSaleChaChingPush(testPayload),
      ]);
      const barkConfigured = isBarkConfigured();
      const pushoverConfigured = isPushoverConfigured();
      return NextResponse.json({
        ok: true,
        configured: barkConfigured || pushoverConfigured,
        barkConfigured,
        pushoverConfigured,
        sent: Boolean(barkRes.sent || pushRes.sent),
        bark: barkRes,
        pushover: pushRes,
        skipped: Boolean(barkRes.skipped && pushRes.skipped),
        reason: barkRes.sent || pushRes.sent ? null : (barkRes.reason || pushRes.reason || null),
        error: barkRes.error || pushRes.error || null,
      });
    }

    // 19. SEND DIRECT TEST BARK IPHONE CHA-CHING PUSH
    if (action === 'test_bark_chaching') {
      const barkRes = await sendSaleChaChingBark({
        amountUsd: 59,
        currency: 'USD',
        productLabel: 'Test Sale (Starter Annual)',
        customerEmail: adminUser.email,
        orderId: `test_${Date.now()}`,
      });
      return NextResponse.json({
        ok: true,
        configured: isBarkConfigured(),
        sent: Boolean(barkRes.sent),
        skipped: Boolean(barkRes.skipped),
        reason: barkRes.reason || null,
        error: barkRes.error || null,
      });
    }

    return NextResponse.json({ error: `Unknown admin action: ${action}` }, { status: 400 });
  } catch (err) {
    console.error(`[ADMIN CONSOLE POST ERROR: ${action}]`, err);
    return NextResponse.json(
      { error: 'Admin mutation failed.' },
      { status: 500 }
    );
  }
}
