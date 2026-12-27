import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from './payment-vault.js';
import {
  ALL_ADMIN_TABS,
  DEFAULT_STAFF_TABS,
  OWNER_EMAILS,
  PRIMARY_OWNER_EMAILS,
  STAFF_ASSIGNABLE_TABS,
  STAFF_TAB_METADATA,
  ADMIN_ACTION_PERMISSIONS,
  buildMemberAppMetadata,
  canRunConsoleAction,
  isOwnerEmail,
  isPrimaryOwnerEmail,
  normalizeAdminEmail,
  resolveAdminAccess,
  sanitizeStaffTabs,
} from './admin-roles.js';

export {
  ALL_ADMIN_TABS,
  DEFAULT_STAFF_TABS,
  OWNER_EMAILS,
  PRIMARY_OWNER_EMAILS,
  STAFF_ASSIGNABLE_TABS,
  STAFF_TAB_METADATA,
  ADMIN_ACTION_PERMISSIONS,
  buildMemberAppMetadata,
  canRunConsoleAction,
  isOwnerEmail,
  isPrimaryOwnerEmail,
  normalizeAdminEmail,
  resolveAdminAccess,
  sanitizeStaffTabs,
};

export async function requireAdminAccess(req, { requiredTab = null, requireFullAdmin = false } = {}) {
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
    supabaseAdmin = getSupabaseAdminClient();
  } catch (err) {
    console.error('[ADMIN AUTH CONFIG ERROR]:', err?.message || err);
    return {
      errorResponse: NextResponse.json(
        { error: 'Admin service unavailable.' },
        { status: 500 }
      ),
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

  const access = await resolveAdminAccess(supabaseAdmin, user);
  if (!access.allowed) {
    const message =
      access.reason === 'revoked'
        ? 'Forbidden: Your team access has been revoked.'
        : 'Forbidden: Administrator privileges required.';
    return {
      errorResponse: NextResponse.json({ error: message }, { status: 403 }),
    };
  }

  if (requireFullAdmin && access.role === 'staff') {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden: Full Administrator access required.' },
        { status: 403 }
      ),
    };
  }

  if (requiredTab && !access.allowedTabs.includes(requiredTab)) {
    return {
      errorResponse: NextResponse.json(
        { error: `Forbidden: Missing permission for ${requiredTab}.` },
        { status: 403 }
      ),
    };
  }

  return { supabaseAdmin, adminUser: user, access };
}
