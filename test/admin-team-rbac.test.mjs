import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  ALL_ADMIN_TABS,
  DEFAULT_STAFF_TABS,
  OWNER_EMAILS,
  PRIMARY_OWNER_EMAILS,
  buildMemberAppMetadata,
  canRunConsoleAction,
  isOwnerEmail,
  isPrimaryOwnerEmail,
  resolveAdminAccess,
  sanitizeStaffTabs,
} from '../app/lib/admin-roles.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('OWNER_EMAILS always resolve to owner role with full privileges', async () => {
  assert.equal(isOwnerEmail('anouarkharbache@gmail.com'), true);
  assert.equal(isOwnerEmail('ADMIN@0MACHINE.COM'), true);
  assert.equal(isOwnerEmail('stranger@example.com'), false);

  const mockSupabase = {
    from: () => ({
      select: () => ({
        or: () => ({
          limit: async () => ({ data: [], error: null }),
        }),
      }),
    }),
  };

  const access = await resolveAdminAccess(mockSupabase, {
    id: 'owner-1',
    email: 'anouarkharbache@gmail.com',
    email_confirmed_at: '2026-01-01T00:00:00Z',
  });
  assert.equal(access.allowed, true);
  assert.equal(access.role, 'owner');
  assert.equal(access.canManageTeam, true);
  assert.equal(access.canAccessSecrets, true);
  assert.deepEqual(access.allowedTabs, ALL_ADMIN_TABS);
  assert.equal(isPrimaryOwnerEmail('anouarkharbache@gmail.com'), true);
  assert.equal(isPrimaryOwnerEmail('jocasisto@gmail.com'), false);
  assert.equal(PRIMARY_OWNER_EMAILS.size, 1);
  assert.ok(OWNER_EMAILS.size >= 8);
});

test('sanitizeStaffTabs strips forbidden tabs and defaults cleanly', () => {
  const cleaned = sanitizeStaffTabs([
    'designs',
    'gateways',
    'email_studio',
    'ai_wallet',
    'discounts',
    'team',
    'messages',
    'designs',
  ]);
  assert.deepEqual(cleaned, ['designs', 'messages']);
  assert.deepEqual(sanitizeStaffTabs(['gateways', 'team']), DEFAULT_STAFF_TABS);
  assert.deepEqual(sanitizeStaffTabs([]), DEFAULT_STAFF_TABS);
});

test('buildMemberAppMetadata never grants is_admin to staff and clears flags on revoke', () => {
  const staffMeta = buildMemberAppMetadata('staff', ['designs', 'gateways', 'team'], true);
  assert.equal(staffMeta.is_admin, false);
  assert.equal(staffMeta.is_staff, true);
  assert.equal(staffMeta.admin_role, 'staff');
  assert.deepEqual(staffMeta.admin_tabs, ['designs']);

  const adminMeta = buildMemberAppMetadata('admin', [], true);
  assert.equal(adminMeta.is_admin, true);
  assert.equal(adminMeta.is_staff, false);
  assert.equal(adminMeta.admin_role, 'admin');

  const revokedMeta = buildMemberAppMetadata('admin', ALL_ADMIN_TABS, false);
  assert.equal(revokedMeta.is_admin, false);
  assert.equal(revokedMeta.is_staff, false);
  assert.equal(revokedMeta.admin_role, null);
  assert.deepEqual(revokedMeta.admin_tabs, []);
});

test('canRunConsoleAction enforces strict RBAC boundaries for staff vs admin', () => {
  const staffAccess = {
    allowed: true,
    role: 'staff',
    allowedTabs: ['overview', 'designs', 'messages'],
  };
  assert.equal(canRunConsoleAction(staffAccess, 'create_design'), true);
  assert.equal(canRunConsoleAction(staffAccess, 'mark_message_read'), true);
  assert.equal(canRunConsoleAction(staffAccess, 'create_blog'), false);
  assert.equal(canRunConsoleAction(staffAccess, 'gift_credits'), false);
  assert.equal(canRunConsoleAction(staffAccess, 'override_plan'), false);
  assert.equal(canRunConsoleAction(staffAccess, 'save_gateway'), false);
  assert.equal(canRunConsoleAction(staffAccess, 'create_promo'), false);
  assert.equal(canRunConsoleAction(staffAccess, 'unknown_action'), false);

  const adminAccess = {
    allowed: true,
    role: 'admin',
    allowedTabs: ALL_ADMIN_TABS,
  };
  assert.equal(canRunConsoleAction(adminAccess, 'save_gateway'), true);
  assert.equal(canRunConsoleAction(adminAccess, 'gift_credits'), true);
});

test('resolveAdminAccess immediately blocks revoked members even with stale is_admin JWT', async () => {
  const mockSupabaseRevoked = {
    from: () => ({
      select: () => ({
        or: () => ({
          limit: async () => ({
            data: [
              {
                id: 'm-1',
                user_id: 'u-1',
                email: 'ex-admin@example.com',
                role: 'admin',
                allowed_tabs: ALL_ADMIN_TABS,
                active: false,
              },
            ],
            error: null,
          }),
        }),
      }),
    }),
  };

  const revokedAccess = await resolveAdminAccess(mockSupabaseRevoked, {
    id: 'u-1',
    email: 'ex-admin@example.com',
    email_confirmed_at: '2026-01-01T00:00:00Z',
    app_metadata: { is_admin: true },
  });
  assert.equal(revokedAccess.allowed, false);
  assert.equal(revokedAccess.reason, 'revoked');

  const mockSupabaseStaff = {
    from: () => ({
      select: () => ({
        or: () => ({
          limit: async () => ({
            data: [
              {
                id: 'm-2',
                user_id: 'u-2',
                email: 'helper@example.com',
                role: 'staff',
                allowed_tabs: ['designs', 'gateways'],
                active: true,
              },
            ],
            error: null,
          }),
        }),
      }),
    }),
  };

  const staffAccess = await resolveAdminAccess(mockSupabaseStaff, {
    id: 'u-2',
    email: 'helper@example.com',
    email_confirmed_at: '2026-01-01T00:00:00Z',
    app_metadata: { is_staff: true },
  });
  assert.equal(staffAccess.allowed, true);
  assert.equal(staffAccess.role, 'staff');
  assert.equal(staffAccess.canManageTeam, false);
  assert.equal(staffAccess.canAccessSecrets, false);
  assert.deepEqual(staffAccess.allowedTabs, ['designs']);

  // Secondary legacy email blocked when tombstoned (removed_at set)
  const mockSupabaseTombstone = {
    from: () => ({
      select: () => ({
        or: () => ({
          limit: async () => ({
            data: [
              {
                id: 'm-3',
                user_id: 'u-3',
                email: 'jocasisto@gmail.com',
                role: 'staff',
                allowed_tabs: [],
                active: false,
                removed_at: '2026-12-27T18:00:00Z',
              },
            ],
            error: null,
          }),
        }),
      }),
    }),
  };

  const deletedLegacy = await resolveAdminAccess(mockSupabaseTombstone, {
    id: 'u-3',
    email: 'jocasisto@gmail.com',
    email_confirmed_at: '2026-01-01T00:00:00Z',
    app_metadata: { is_admin: true },
  });
  assert.equal(deletedLegacy.allowed, false);
  assert.equal(deletedLegacy.reason, 'revoked');
});

test('All admin API routes enforce requireAdminAccess RBAC guards', () => {
  const teamRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/team/route.js'), 'utf8');
  assert.match(teamRoute, /requireAdminAccess\(req,\s*\{\s*requireFullAdmin:\s*true\s*\}\)/);

  const consoleRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/console/route.js'), 'utf8');
  assert.match(consoleRoute, /requireAdminAccess/);
  assert.match(consoleRoute, /canRunConsoleAction/);

  const emailRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/route.js'), 'utf8');
  assert.match(emailRoute, /requireAdminAccess\(req,\s*\{\s*requireFullAdmin:\s*true\s*\}\)/);

  const aiWriteRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/email/ai-write/route.js'), 'utf8');
  assert.match(aiWriteRoute, /requireAdminAccess\(req,\s*\{\s*requireFullAdmin:\s*true\s*\}\)/);
});
