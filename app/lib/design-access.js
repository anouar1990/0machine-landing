export const DESIGN_ADMIN_EMAILS = new Set([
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

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function isFreeSampleDesignRow(design) {
  if (!design || typeof design !== 'object') return false;
  if (design.is_premium === false) return true;
  if (Array.isArray(design.tags)) {
    return design.tags.some((t) => String(t).toLowerCase() === 'free');
  }
  return false;
}

export function isVerifiedVaultAdmin(user) {
  if (!user || typeof user !== 'object') return false;
  if (user?.app_metadata?.is_admin === true) return true;
  const email = (user.email || '').toLowerCase().trim();
  const isConfirmed = Boolean(user.email_confirmed_at);
  return Boolean(isConfirmed && email && DESIGN_ADMIN_EMAILS.has(email));
}

export function hasPaidVaultEntitlement(userSettings, nowMs = Date.now()) {
  if (!userSettings || typeof userSettings !== 'object') return false;
  const plan = String(userSettings.plan || 'free').toLowerCase().trim();
  const status = String(userSettings.subscription_status || 'free').toLowerCase().trim();

  if (plan !== 'pro' && plan !== 'starter') {
    return false;
  }

  // Strictly block trialing, canceled, past_due, or free statuses
  if (status !== 'active') {
    return false;
  }

  if (userSettings.current_period_end) {
    const endMs = new Date(userSettings.current_period_end).getTime();
    if (!Number.isNaN(endMs) && endMs <= nowMs) {
      return false;
    }
  }

  return true;
}

export function canAccessDesignDownload({ design, userSettings, user, nowMs = Date.now() }) {
  if (!design) {
    return { allowed: false, reason: 'not_found' };
  }
  if (isVerifiedVaultAdmin(user)) {
    return { allowed: true, reason: 'admin' };
  }
  if (isFreeSampleDesignRow(design)) {
    return { allowed: true, reason: 'free_sample' };
  }
  if (hasPaidVaultEntitlement(userSettings, nowMs)) {
    return { allowed: true, reason: 'paid_subscription' };
  }
  return { allowed: false, reason: 'upgrade_required' };
}

export function parseDesignFileTargets(rawFileUrl) {
  const val = typeof rawFileUrl === 'string' ? rawFileUrl.trim() : '';
  if (!val) return [];

  if (val.startsWith('{')) {
    try {
      const parsed = JSON.parse(val);
      const targets = [];
      if (parsed.drive && typeof parsed.drive === 'string') {
        targets.push({ provider: 'drive', rawTarget: parsed.drive.trim() });
      }
      if (parsed.mega && typeof parsed.mega === 'string') {
        targets.push({ provider: 'mega', rawTarget: parsed.mega.trim() });
      }
      if (targets.length > 0) return targets;
    } catch {
      // Fall through to single-target parsing
    }
  }

  if (/^https?:\/\//i.test(val)) {
    return [{ provider: val.includes('mega.nz') ? 'mega' : 'drive', rawTarget: val }];
  }

  return [{ provider: 'storage', rawTarget: val }];
}
