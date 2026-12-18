export const PRODUCTION_WORKSPACE_URL = 'https://app.0machine.com';
export const LOCAL_DEFAULT_WORKSPACE_URL = 'http://localhost:8085';

export const ALLOWED_WORKSPACE_DESTINATIONS = new Set([
  'dashboard',
  'account',
  'billing',
  'credits',
  'settings',
]);

function normalizeHttpOrigin(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function isProductionWorkspaceOrigin(origin) {
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host === 'app.0machine.com';
  } catch {
    return false;
  }
}

/**
 * Resolves the active Workspace origin (app.0machine.com in production,
 * http://localhost:8085 during local dev unless overridden via NEXT_PUBLIC_WORKSPACE_URL).
 */
export function resolveWorkspaceBaseUrl({
  envUrl,
  hostname,
  isStaging,
} = {}) {
  const configuredEnv =
    envUrl !== undefined ? envUrl : process.env.NEXT_PUBLIC_WORKSPACE_URL;
  const stagingFlag =
    isStaging !== undefined
      ? Boolean(isStaging)
      : process.env.NEXT_PUBLIC_APP_ENV === 'staging' ||
        process.env.VERCEL_ENV === 'preview';

  const normalizedEnv = normalizeHttpOrigin(configuredEnv);
  if (normalizedEnv) {
    if (stagingFlag && isProductionWorkspaceOrigin(normalizedEnv)) {
      throw new Error(
        'Staging isolation violation: NEXT_PUBLIC_WORKSPACE_URL cannot point to production app.0machine.com in staging/preview.'
      );
    }
    return normalizedEnv;
  }

  const host = String(
    hostname !== undefined
      ? hostname
      : typeof window !== 'undefined' && window.location
        ? window.location.hostname
        : ''
  )
    .toLowerCase()
    .trim();

  if (host === 'localhost' || host === '127.0.0.1') {
    return LOCAL_DEFAULT_WORKSPACE_URL;
  }

  if (stagingFlag) {
    return '';
  }

  return PRODUCTION_WORKSPACE_URL;
}

/**
 * Builds a safe, allowlisted deep-link URL into the 0Machine Workspace.
 * Rejects arbitrary URLs or unknown destination identifiers to prevent open redirects.
 */
export function buildWorkspaceDestinationUrl(
  dest = 'dashboard',
  {
    baseUrl,
    mode,
    envUrl,
    hostname,
    isStaging,
  } = {}
) {
  const resolvedBase =
    normalizeHttpOrigin(baseUrl) ||
    resolveWorkspaceBaseUrl({ envUrl, hostname, isStaging }) ||
    PRODUCTION_WORKSPACE_URL;

  const url = new URL(resolvedBase);
  const cleanDest = String(dest || '').toLowerCase().trim();
  if (ALLOWED_WORKSPACE_DESTINATIONS.has(cleanDest) && cleanDest !== 'dashboard') {
    url.searchParams.set('dest', cleanDest);
  } else if (cleanDest === 'dashboard' && mode === 'signin') {
    url.searchParams.set('dest', 'dashboard');
  }

  if (mode === 'signin' || mode === 'signup') {
    url.searchParams.set('mode', mode);
  }

  return url.toString();
}
