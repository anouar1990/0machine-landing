export const COOKIE_CONSENT_STORAGE_KEY = '0machine_cookie_consent_v1';
export const COOKIE_CONSENT_COOKIE = '0m_cookie_consent';
export const COOKIE_CONSENT_EVENT = '0machine:cookie-consent';
export const OPEN_COOKIE_SETTINGS_EVENT = '0machine:open-cookie-settings';

export function normalizeConsent(input) {
  if (!input || typeof input !== 'object') return null;
  return {
    necessary: true,
    analytics: Boolean(input.analytics),
    marketing: Boolean(input.marketing),
    updatedAt: typeof input.updatedAt === 'string' && input.updatedAt ? input.updatedAt : new Date().toISOString(),
    version: 1,
  };
}

export function readCookieConsent() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return normalizeConsent(parsed);
    }
  } catch {
    // ignore storage errors
  }
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|; )${COOKIE_CONSENT_COOKIE}=([^;]+)`)
    );
    if (match && match[1]) {
      return normalizeConsent(JSON.parse(decodeURIComponent(match[1])));
    }
  } catch {
    // ignore cookie errors
  }
  return null;
}

export function applyConsentToTrackers(consent) {
  if (typeof window === 'undefined') return;
  const safe = normalizeConsent(consent) || {
    necessary: true,
    analytics: false,
    marketing: false,
  };

  try {
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: safe.analytics ? 'granted' : 'denied',
        ad_storage: safe.marketing ? 'granted' : 'denied',
        ad_user_data: safe.marketing ? 'granted' : 'denied',
        ad_personalization: safe.marketing ? 'granted' : 'denied',
      });
    }
  } catch {
    // ignore gtag errors
  }

  try {
    if (typeof window.fbq === 'function') {
      window.fbq('consent', safe.marketing ? 'grant' : 'revoke');
    }
  } catch {
    // ignore fbq errors
  }

  try {
    if (window.ttq) {
      if (safe.marketing && typeof window.ttq.enableCookie === 'function') {
        window.ttq.enableCookie();
      } else if (!safe.marketing && typeof window.ttq.disableCookie === 'function') {
        window.ttq.disableCookie();
      }
    }
  } catch {
    // ignore ttq errors
  }
}

export function saveCookieConsent({ analytics = false, marketing = false } = {}) {
  const consent = normalizeConsent({
    analytics: Boolean(analytics),
    marketing: Boolean(marketing),
    updatedAt: new Date().toISOString(),
  });

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(consent));
    } catch {
      // ignore storage errors
    }
    try {
      const encoded = encodeURIComponent(JSON.stringify(consent));
      const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${COOKIE_CONSENT_COOKIE}=${encoded}; path=/; max-age=31536000; SameSite=Lax${secureFlag}`;
    } catch {
      // ignore cookie errors
    }
    applyConsentToTrackers(consent);
    try {
      window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT, { detail: consent }));
    } catch {
      // ignore dispatch errors
    }
  }

  return consent;
}

export function openCookieSettings() {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
  } catch {
    // ignore dispatch errors
  }
}
