import { NextResponse } from 'next/server';
import {
  ALL_ADMIN_TABS,
  OWNER_EMAILS,
  PRIMARY_OWNER_EMAILS,
  STAFF_TAB_METADATA,
  buildMemberAppMetadata,
  isOwnerEmail,
  isPrimaryOwnerEmail,
  normalizeAdminEmail,
  requireAdminAccess,
  sanitizeStaffTabs,
} from '../../../lib/admin-auth.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function listAllAuthUsers(supabaseAdmin) {
  const perPage = 1000;
  const maxPages = 20;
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

function formatTeamMember(row, authUser = null) {
  const email = normalizeAdminEmail(row.email);
  const isProtectedOwner = Boolean(isPrimaryOwnerEmail(email));
  const role = isProtectedOwner ? 'owner' : row.role === 'admin' ? 'admin' : 'staff';
  return {
    id: row.id,
    userId: row.user_id || authUser?.id || null,
    email,
    fullName: row.full_name || authUser?.user_metadata?.full_name || '',
    role,
    allowedTabs:
      role === 'owner' || role === 'admin'
        ? [...ALL_ADMIN_TABS]
        : sanitizeStaffTabs(row.allowed_tabs),
    active: isProtectedOwner ? true : row.active !== false && !row.removed_at,
    isProtectedOwner,
    isLegacy: Boolean(row.isLegacy),
    addedBy: row.added_by || (isProtectedOwner ? 'Founder' : row.isLegacy ? 'Legacy' : null),
    createdAt: row.created_at || authUser?.created_at || null,
    updatedAt: row.updated_at || null,
    lastSignInAt: authUser?.last_sign_in_at || null,
    emailConfirmed: Boolean(authUser?.email_confirmed_at),
  };
}

async function resolveTargetMember({ supabaseAdmin, id, email }) {
  const cleanId = String(id || '').trim();
  const cleanEmail = normalizeAdminEmail(
    email || (cleanId.startsWith('legacy:') ? cleanId.slice(7) : '')
  );

  let dbRow = null;
  if (UUID_REGEX.test(cleanId)) {
    const { data, error } = await supabaseAdmin
      .from('admin_team_members')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();
    if (error) throw error;
    dbRow = data || null;
  } else if (cleanEmail) {
    const { data, error } = await supabaseAdmin
      .from('admin_team_members')
      .select('*')
      .eq('email', cleanEmail)
      .maybeSingle();
    if (error) throw error;
    dbRow = data || null;
  }

  const targetEmail = normalizeAdminEmail(dbRow?.email || cleanEmail);
  return { dbRow, targetEmail };
}

export async function GET(req) {
  const auth = await requireAdminAccess(req, { requireFullAdmin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin, adminUser, access } = auth;

  try {
    const { searchParams } = new URL(req.url);
    const q = String(searchParams.get('q') || '').trim().toLowerCase().slice(0, 100);

    const [{ data: dbRows, error: dbErr }, authUsers] = await Promise.all([
      supabaseAdmin
        .from('admin_team_members')
        .select('*')
        .order('created_at', { ascending: false }),
      listAllAuthUsers(supabaseAdmin),
    ]);

    if (dbErr) throw dbErr;

    const authByEmail = new Map();
    const authById = new Map();
    for (const u of authUsers) {
      if (u.email) authByEmail.set(normalizeAdminEmail(u.email), u);
      if (u.id) authById.set(u.id, u);
    }

    const dbByEmail = new Map();
    for (const r of dbRows || []) {
      dbByEmail.set(normalizeAdminEmail(r.email), r);
    }

    const members = [];

    // 1. Primary protected owner account(s)
    for (const primaryEmail of PRIMARY_OWNER_EMAILS) {
      const authUser = authByEmail.get(primaryEmail) || null;
      members.push(
        formatTeamMember(
          {
            id: `owner:${primaryEmail}`,
            user_id: authUser?.id || null,
            email: primaryEmail,
            full_name: authUser?.user_metadata?.full_name || '',
            role: 'owner',
            allowed_tabs: ALL_ADMIN_TABS,
            active: true,
            added_by: 'Founder',
            created_at: authUser?.created_at || null,
          },
          authUser
        )
      );
    }

    // 2. Active/revoked DB-managed members (excluding removed tombstones & primary owners)
    const activeListedEmails = new Set(PRIMARY_OWNER_EMAILS);
    for (const r of dbRows || []) {
      const em = normalizeAdminEmail(r.email);
      if (isPrimaryOwnerEmail(em) || r.removed_at) continue;
      activeListedEmails.add(em);
      const authUser = (r.user_id && authById.get(r.user_id)) || authByEmail.get(em) || null;
      members.push(formatTeamMember(r, authUser));
    }

    // 3. Secondary legacy owner/admin emails not yet in DB (skipped automatically if tombstoned!)
    for (const legacyEmail of OWNER_EMAILS) {
      if (isPrimaryOwnerEmail(legacyEmail) || dbByEmail.has(legacyEmail)) continue;
      const authUser = authByEmail.get(legacyEmail) || null;
      if (authUser || legacyEmail === 'admin@0machine.com') {
        activeListedEmails.add(legacyEmail);
        members.push(
          formatTeamMember(
            {
              id: `legacy:${legacyEmail}`,
              user_id: authUser?.id || null,
              email: legacyEmail,
              full_name: authUser?.user_metadata?.full_name || '',
              role: 'admin',
              allowed_tabs: ALL_ADMIN_TABS,
              active: true,
              isLegacy: true,
              added_by: 'Legacy',
              created_at: authUser?.created_at || null,
            },
            authUser
          )
        );
      }
    }

    const existingUsers = authUsers
      .filter((u) => {
        const em = normalizeAdminEmail(u.email);
        if (!em || activeListedEmails.has(em)) return false;
        if (!q) return true;
        const name = String(u.user_metadata?.full_name || '').toLowerCase();
        return em.includes(q) || name.includes(q);
      })
      .slice(0, 100)
      .map((u) => ({
        userId: u.id,
        email: normalizeAdminEmail(u.email),
        fullName: String(u.user_metadata?.full_name || ''),
        lastSignInAt: u.last_sign_in_at || null,
      }));

    return NextResponse.json({
      ok: true,
      viewer: {
        email: normalizeAdminEmail(adminUser.email),
        role: access.role,
      },
      members,
      staffTabOptions: STAFF_TAB_METADATA,
      existingUsers,
    });
  } catch (err) {
    console.error('[ADMIN TEAM GET ERROR]:', err?.message || err);
    return NextResponse.json(
      { error: 'Failed to load team members.' },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  const auth = await requireAdminAccess(req, { requireFullAdmin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin, adminUser } = auth;
  const actorEmail = normalizeAdminEmail(adminUser.email);

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const action = String(body?.action || '').trim();

  try {
    if (action === 'add_member') {
      const email = normalizeAdminEmail(body.email);
      const fullName = String(body.fullName || '').trim().slice(0, 80);
      const password = typeof body.password === 'string' ? body.password : '';
      const role = body.role === 'admin' ? 'admin' : body.role === 'staff' ? 'staff' : null;
      const allowedTabs = role === 'staff' ? sanitizeStaffTabs(body.allowedTabs) : [...ALL_ADMIN_TABS];

      if (!email || !EMAIL_REGEX.test(email)) {
        return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
      }
      if (!role) {
        return NextResponse.json({ error: 'Role must be admin or staff.' }, { status: 400 });
      }
      if (isPrimaryOwnerEmail(email)) {
        return NextResponse.json(
          { error: 'Primary owner account already has permanent full access.' },
          { status: 400 }
        );
      }

      const authUsers = await listAllAuthUsers(supabaseAdmin);
      const existingAuth = authUsers.find((u) => normalizeAdminEmail(u.email) === email) || null;
      const appMeta = buildMemberAppMetadata(role, allowedTabs, true);

      let targetAuthUser;
      let mode;

      if (existingAuth) {
        if (password && (password.length < 8 || password.length > 128)) {
          return NextResponse.json(
            { error: 'Password must be between 8 and 128 characters.' },
            { status: 400 }
          );
        }
        const updatePayload = {
          app_metadata: { ...(existingAuth.app_metadata || {}), ...appMeta },
          email_confirm: true,
        };
        if (password) updatePayload.password = password;
        if (fullName) {
          updatePayload.user_metadata = {
            ...(existingAuth.user_metadata || {}),
            full_name: fullName,
          };
        }
        const { data: updatedAuth, error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
          existingAuth.id,
          updatePayload
        );
        if (updErr) throw updErr;
        targetAuthUser = updatedAuth?.user || existingAuth;
        mode = 'promoted';
      } else {
        if (!password || password.length < 8 || password.length > 128) {
          return NextResponse.json(
            { error: 'Password must be at least 8 characters for a new user.' },
            { status: 400 }
          );
        }
        const { data: createdAuth, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: fullName ? { full_name: fullName } : {},
          app_metadata: appMeta,
        });
        if (createErr) throw createErr;
        targetAuthUser = createdAuth?.user;
        mode = 'created';
      }

      const nowIso = new Date().toISOString();
      const { data: savedRow, error: saveErr } = await supabaseAdmin
        .from('admin_team_members')
        .upsert(
          {
            user_id: targetAuthUser?.id || null,
            email,
            full_name: fullName || targetAuthUser?.user_metadata?.full_name || '',
            role,
            allowed_tabs: allowedTabs,
            active: true,
            removed_at: null,
            added_by: actorEmail,
            updated_at: nowIso,
          },
          { onConflict: 'email' }
        )
        .select('*')
        .single();

      if (saveErr) throw saveErr;

      return NextResponse.json({
        ok: true,
        mode,
        member: formatTeamMember(savedRow, targetAuthUser),
      });
    }

    if (action === 'update_member') {
      const { dbRow, targetEmail } = await resolveTargetMember({
        supabaseAdmin,
        id: body.id,
        email: body.email,
      });

      if (!targetEmail || (!dbRow && !isOwnerEmail(targetEmail))) {
        return NextResponse.json({ error: 'Team member not found.' }, { status: 404 });
      }
      if (isPrimaryOwnerEmail(targetEmail)) {
        return NextResponse.json(
          { error: 'Primary owner account cannot be modified.' },
          { status: 403 }
        );
      }

      const nextRole =
        body.role === 'admin' ? 'admin' : body.role === 'staff' ? 'staff' : dbRow?.role || 'admin';
      const nextActive = typeof body.active === 'boolean' ? body.active : dbRow ? dbRow.active : true;
      const nextTabs =
        nextRole === 'staff'
          ? sanitizeStaffTabs(body.allowedTabs ?? dbRow?.allowed_tabs)
          : [...ALL_ADMIN_TABS];
      const nextName =
        typeof body.fullName === 'string'
          ? body.fullName.trim().slice(0, 80)
          : dbRow?.full_name || '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (targetEmail === actorEmail && (!nextActive || nextRole === 'staff')) {
        return NextResponse.json(
          { error: 'You cannot demote or revoke your own account.' },
          { status: 400 }
        );
      }
      if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) {
        return NextResponse.json(
          { error: 'New password must be between 8 and 128 characters.' },
          { status: 400 }
        );
      }

      let targetAuthUser = null;
      if (dbRow?.user_id) {
        const { data } = await supabaseAdmin.auth.admin.getUserById(dbRow.user_id);
        targetAuthUser = data?.user || null;
      } else {
        const authUsers = await listAllAuthUsers(supabaseAdmin);
        targetAuthUser = authUsers.find((u) => normalizeAdminEmail(u.email) === targetEmail) || null;
      }

      if (targetAuthUser?.id) {
        const updatePayload = {
          app_metadata: {
            ...(targetAuthUser.app_metadata || {}),
            ...buildMemberAppMetadata(nextRole, nextTabs, nextActive),
          },
        };
        if (newPassword) updatePayload.password = newPassword;
        if (typeof body.fullName === 'string') {
          updatePayload.user_metadata = {
            ...(targetAuthUser.user_metadata || {}),
            full_name: nextName,
          };
        }
        const { data: updatedAuth, error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
          targetAuthUser.id,
          updatePayload
        );
        if (updErr) throw updErr;
        targetAuthUser = updatedAuth?.user || targetAuthUser;
      }

      const nowIso = new Date().toISOString();
      const { data: savedRow, error: rowErr } = await supabaseAdmin
        .from('admin_team_members')
        .upsert(
          {
            user_id: targetAuthUser?.id || dbRow?.user_id || null,
            email: targetEmail,
            full_name: nextName,
            role: nextRole,
            allowed_tabs: nextTabs,
            active: nextActive,
            removed_at: null,
            added_by: dbRow?.added_by || actorEmail,
            updated_at: nowIso,
          },
          { onConflict: 'email' }
        )
        .select('*')
        .single();

      if (rowErr) throw rowErr;

      return NextResponse.json({
        ok: true,
        member: formatTeamMember(savedRow, targetAuthUser),
      });
    }

    if (action === 'revoke_member') {
      const { dbRow, targetEmail } = await resolveTargetMember({
        supabaseAdmin,
        id: body.id,
        email: body.email,
      });

      if (!targetEmail || (!dbRow && !isOwnerEmail(targetEmail))) {
        return NextResponse.json({ error: 'Team member not found.' }, { status: 404 });
      }
      if (isPrimaryOwnerEmail(targetEmail)) {
        return NextResponse.json(
          { error: 'Primary owner account cannot be revoked.' },
          { status: 403 }
        );
      }
      if (targetEmail === actorEmail) {
        return NextResponse.json(
          { error: 'You cannot revoke your own access.' },
          { status: 400 }
        );
      }

      let targetAuthUser = null;
      if (dbRow?.user_id) {
        const { data } = await supabaseAdmin.auth.admin.getUserById(dbRow.user_id);
        targetAuthUser = data?.user || null;
      } else {
        const authUsers = await listAllAuthUsers(supabaseAdmin);
        targetAuthUser = authUsers.find((u) => normalizeAdminEmail(u.email) === targetEmail) || null;
      }

      if (targetAuthUser?.id) {
        const { data: updatedAuth, error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
          targetAuthUser.id,
          {
            app_metadata: {
              ...(targetAuthUser.app_metadata || {}),
              ...buildMemberAppMetadata('staff', [], false),
            },
          }
        );
        if (updErr) throw updErr;
        targetAuthUser = updatedAuth?.user || targetAuthUser;
      }

      const nowIso = new Date().toISOString();
      const { data: savedRow, error: rowErr } = await supabaseAdmin
        .from('admin_team_members')
        .upsert(
          {
            user_id: targetAuthUser?.id || dbRow?.user_id || null,
            email: targetEmail,
            full_name: dbRow?.full_name || targetAuthUser?.user_metadata?.full_name || '',
            role: dbRow?.role || 'admin',
            allowed_tabs: dbRow?.allowed_tabs || ALL_ADMIN_TABS,
            active: false,
            removed_at: null,
            added_by: dbRow?.added_by || actorEmail,
            updated_at: nowIso,
          },
          { onConflict: 'email' }
        )
        .select('*')
        .single();

      if (rowErr) throw rowErr;

      return NextResponse.json({
        ok: true,
        member: formatTeamMember(savedRow, targetAuthUser),
      });
    }

    if (action === 'delete_member') {
      const { dbRow, targetEmail } = await resolveTargetMember({
        supabaseAdmin,
        id: body.id,
        email: body.email,
      });

      if (!targetEmail || (!dbRow && !isOwnerEmail(targetEmail))) {
        return NextResponse.json({ error: 'Team member not found.' }, { status: 404 });
      }
      if (isPrimaryOwnerEmail(targetEmail)) {
        return NextResponse.json(
          { error: 'Primary owner account cannot be deleted.' },
          { status: 403 }
        );
      }
      if (targetEmail === actorEmail) {
        return NextResponse.json(
          { error: 'You cannot delete your own account.' },
          { status: 400 }
        );
      }

      let targetAuthUser = null;
      if (dbRow?.user_id) {
        const { data } = await supabaseAdmin.auth.admin.getUserById(dbRow.user_id);
        targetAuthUser = data?.user || null;
      } else {
        const authUsers = await listAllAuthUsers(supabaseAdmin);
        targetAuthUser = authUsers.find((u) => normalizeAdminEmail(u.email) === targetEmail) || null;
      }

      if (targetAuthUser?.id) {
        await supabaseAdmin.auth.admin.updateUserById(targetAuthUser.id, {
          app_metadata: {
            ...(targetAuthUser.app_metadata || {}),
            ...buildMemberAppMetadata('staff', [], false),
          },
        });
      }

      const nowIso = new Date().toISOString();
      const { error: tombErr } = await supabaseAdmin
        .from('admin_team_members')
        .upsert(
          {
            user_id: targetAuthUser?.id || dbRow?.user_id || null,
            email: targetEmail,
            full_name: dbRow?.full_name || targetAuthUser?.user_metadata?.full_name || '',
            role: 'staff',
            allowed_tabs: [],
            active: false,
            removed_at: nowIso,
            added_by: dbRow?.added_by || actorEmail,
            updated_at: nowIso,
          },
          { onConflict: 'email' }
        );

      if (tombErr) throw tombErr;
      return NextResponse.json({ ok: true, deletedEmail: targetEmail });
    }

    return NextResponse.json({ error: `Unknown team action: ${action}` }, { status: 400 });
  } catch (err) {
    console.error(`[ADMIN TEAM POST ${action} ERROR]:`, err?.message || err);
    return NextResponse.json(
      { error: err?.message || 'Team action failed.' },
      { status: 500 }
    );
  }
}
