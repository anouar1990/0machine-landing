export const PRIMARY_OWNER_EMAILS = new Set([
  'anouarkharbache@gmail.com',
]);

export const OWNER_EMAILS = new Set([
  'admin@0machine.com',
  'anouarkharbache@gmail.com',
  'cooldelodxf@gmail.com',
  'jocasisto@gmail.com',
  'anwarreal120@gmail.com',
  'admin@cooldelo.com',
  'anouar@cooldelo.com',
  'anouar.kharbache@gmail.com',
]);

export const ALL_ADMIN_TABS = [
  'overview',
  'subscriptions',
  'messages',
  'gateways',
  'ai_wallet',
  'discounts',
  'email_studio',
  'designs',
  'blogs',
  'analytics',
  'funnel',
  'team',
];

export const STAFF_ASSIGNABLE_TABS = [
  'overview',
  'subscriptions',
  'messages',
  'designs',
  'blogs',
  'analytics',
  'funnel',
];

export const STAFF_TAB_METADATA = [
  { id: 'overview', label: 'Overview', description: 'Workspace KPIs and activity summary' },
  { id: 'subscriptions', label: 'Subscriptions', description: 'Read-only customer directory, no plan overrides' },
  { id: 'messages', label: 'Inquiries', description: 'Read, reply, and manage contact messages' },
  { id: 'designs', label: 'Design Library', description: 'Upload, edit, and organize SVG/DXF assets' },
  { id: 'blogs', label: 'SEO Blogs', description: 'Create and manage blog articles' },
  { id: 'analytics', label: 'Live Analytics', description: 'Read-only traffic and event feed' },
  { id: 'funnel', label: 'Conversion Funnel', description: 'Read-only signup and purchase funnel' },
];

export const DEFAULT_STAFF_TABS = ['overview', 'messages', 'designs', 'blogs'];

const STAFF_ASSIGNABLE_SET = new Set(STAFF_ASSIGNABLE_TABS);

export const ADMIN_ACTION_PERMISSIONS = {
  create_design: 'designs',
  update_design: 'designs',
  delete_design: 'designs',
  bulk_import_designs: 'designs',
  mark_message_read: 'messages',
  delete_message: 'messages',
  create_blog: 'blogs',
  delete_blog: 'blogs',
  gift_credits: 'full_admin',
  override_plan: 'full_admin',
  create_promo: 'full_admin',
  toggle_promo: 'full_admin',
  save_gateway: 'full_admin',
  toggle_gateway: 'full_admin',
  test_gateway: 'full_admin',
  run_ai_credit_recovery: 'full_admin',
  test_recraft_alert: 'full_admin',
  test_pushover_chaching: 'full_admin',
  test_bark_chaching: 'full_admin',
};

export function normalizeAdminEmail(raw) {
  return String(raw ?? '').trim().toLowerCase();
}

export function isPrimaryOwnerEmail(raw) {
  const email = normalizeAdminEmail(raw);
  return Boolean(email && PRIMARY_OWNER_EMAILS.has(email));
}

export function isOwnerEmail(raw) {
  const email = normalizeAdminEmail(raw);
  return Boolean(email && OWNER_EMAILS.has(email));
}

export function sanitizeStaffTabs(rawTabs) {
  const list = Array.isArray(rawTabs) ? rawTabs : [];
  const clean = [];
  const seen = new Set();
  for (const item of list) {
    const id = String(item ?? '').trim().toLowerCase();
    if (STAFF_ASSIGNABLE_SET.has(id) && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
    }
  }
  return clean.length > 0 ? clean : [...DEFAULT_STAFF_TABS];
}

export function canRunConsoleAction(access, action) {
  if (!access || !access.allowed) return false;
  if (access.role === 'owner' || access.role === 'admin') return true;
  if (access.role !== 'staff') return false;
  const rule = ADMIN_ACTION_PERMISSIONS[String(action ?? '').trim()];
  if (!rule || rule === 'full_admin') return false;
  return Array.isArray(access.allowedTabs) && access.allowedTabs.includes(rule);
}

export function buildMemberAppMetadata(role, allowedTabs = [], active = true) {
  if (!active) {
    return {
      is_admin: false,
      is_staff: false,
      admin_role: null,
      admin_tabs: [],
    };
  }
  if (role === 'owner' || role === 'admin') {
    return {
      is_admin: true,
      is_staff: false,
      admin_role: role,
      admin_tabs: [...ALL_ADMIN_TABS],
    };
  }
  return {
    is_admin: false,
    is_staff: true,
    admin_role: 'staff',
    admin_tabs: sanitizeStaffTabs(allowedTabs),
  };
}

export async function resolveAdminAccess(supabaseAdmin, user) {
  if (!user || typeof user !== 'object' || !user.email) {
    return { allowed: false, reason: 'unauthenticated' };
  }

  const email = normalizeAdminEmail(user.email);
  const isConfirmed = Boolean(user.email_confirmed_at);

  if (isConfirmed && isPrimaryOwnerEmail(email)) {
    return {
      allowed: true,
      role: 'owner',
      allowedTabs: [...ALL_ADMIN_TABS],
      canManageTeam: true,
      canAccessSecrets: true,
      memberRecord: null,
    };
  }

  if (supabaseAdmin) {
    try {
      const filters = [];
      if (user.id) filters.push(`user_id.eq.${user.id}`);
      if (email) filters.push(`email.eq.${email}`);

      if (filters.length > 0) {
        const { data: rows, error } = await supabaseAdmin
          .from('admin_team_members')
          .select('id, user_id, email, full_name, role, allowed_tabs, active, removed_at')
          .or(filters.join(','))
          .limit(1);

        if (!error && Array.isArray(rows) && rows.length > 0) {
          const row = rows[0];
          if (row.active === false || Boolean(row.removed_at)) {
            return { allowed: false, reason: 'revoked', memberRecord: row };
          }
          if (row.role === 'owner' || row.role === 'admin') {
            return {
              allowed: true,
              role: row.role,
              allowedTabs: [...ALL_ADMIN_TABS],
              canManageTeam: true,
              canAccessSecrets: true,
              memberRecord: row,
            };
          }
          if (row.role === 'staff') {
            return {
              allowed: true,
              role: 'staff',
              allowedTabs: sanitizeStaffTabs(row.allowed_tabs),
              canManageTeam: false,
              canAccessSecrets: false,
              memberRecord: row,
            };
          }
        }
      }
    } catch (err) {
      console.warn('[ADMIN AUTH] Team lookup skipped:', err?.message || err);
    }
  }

  if (isConfirmed && isOwnerEmail(email)) {
    return {
      allowed: true,
      role: 'admin',
      allowedTabs: [...ALL_ADMIN_TABS],
      canManageTeam: true,
      canAccessSecrets: true,
      memberRecord: null,
    };
  }

  if (user.app_metadata?.is_admin === true) {
    return {
      allowed: true,
      role: 'admin',
      allowedTabs: [...ALL_ADMIN_TABS],
      canManageTeam: true,
      canAccessSecrets: true,
      memberRecord: null,
    };
  }

  return { allowed: false, reason: 'forbidden' };
}
