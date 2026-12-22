// Lazy-load Supabase client so the 232KB SDK is not in the critical initial page bundle
let _supabasePromise = null;
async function getSupabase() {
  if (!_supabasePromise) {
    _supabasePromise = import('./supabase').then((mod) => mod.supabase);
  }
  return _supabasePromise;
}

const IS_BROWSER = typeof window !== 'undefined';
export const GA_TRACKING_ID = process.env.NEXT_PUBLIC_GA_TRACKING_ID || 'G-8V921YKC8S';
export const GOOGLE_ADS_PURCHASE_SEND_TO =
  process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_SEND_TO || '';
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1429957431108439';

const firedEventsCache = new Set();

const ATTRIBUTION_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
  'ttclid',
  'gclid',
  'msclkid',
];

const PERSISTENT_DEDUPE_PREFIXES = ['purchase_', 'signup_completed_', 'trial_'];

function isPersistentDedupeKey(dedupeKey) {
  if (!dedupeKey) return false;
  return PERSISTENT_DEDUPE_PREFIXES.some((prefix) => String(dedupeKey).startsWith(prefix));
}

function checkAndRecordDedupe(dedupeKey) {
  if (!dedupeKey) return false;
  if (firedEventsCache.has(dedupeKey)) return true;
  firedEventsCache.add(dedupeKey);

  if (IS_BROWSER && isPersistentDedupeKey(dedupeKey)) {
    try {
      const storageKey = `0machine_conv_${dedupeKey}`;
      if (localStorage.getItem(storageKey)) {
        return true;
      }
      localStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // Ignore private-browsing storage restrictions
    }
  }
  return false;
}

/**
 * Ensures dataLayer/gtag and fbq stub queues exist before external tag scripts finish downloading,
 * so early conversion events (Purchase, Lead, CompleteRegistration, InitiateCheckout) are queued
 * rather than dropped.
 */
function ensureConversionPixelQueues(forceBootstrapScripts = false) {
  if (!IS_BROWSER) return;

  if (!window.dataLayer) {
    window.dataLayer = [];
  }
  if (!window.gtag) {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }

  if (!window.fbq) {
    const n = function fbqStub() {
      if (n.callMethod) {
        n.callMethod.apply(n, arguments);
      } else {
        n.queue.push(arguments);
      }
    };
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    window.fbq = n;
  }

  if (META_PIXEL_ID && !window.__0machineMetaPixelInited) {
    window.__0machineMetaPixelInited = true;
    window.fbq('init', META_PIXEL_ID);
  }

  if (forceBootstrapScripts && typeof document !== 'undefined') {
    if (
      META_PIXEL_ID &&
      !document.querySelector('script[src*="connect.facebook.net/en_US/fbevents.js"]')
    ) {
      const fbScript = document.createElement('script');
      fbScript.async = true;
      fbScript.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(fbScript);
    }
    if (
      GA_TRACKING_ID &&
      !document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}"]`)
    ) {
      const gaScript = document.createElement('script');
      gaScript.async = true;
      gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`;
      document.head.appendChild(gaScript);
      window.gtag('js', new Date());
      window.gtag('config', GA_TRACKING_ID, { page_path: window.location.pathname });
    }
  }
}

/**
 * Capture and store UTM parameters and ad click IDs from URL query params.
 * Never captures personal or sensitive user data.
 */
export function captureUTMs() {
  if (!IS_BROWSER) return;
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const utms = {};
    ATTRIBUTION_KEYS.forEach((key) => {
      const val = urlParams.get(key);
      if (val) utms[key] = val.slice(0, 180);
    });

    if (Object.keys(utms).length > 0) {
      const existing = getSavedUTMs();
      localStorage.setItem('0machine_utm', JSON.stringify({ ...existing, ...utms }));
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Retrieve saved UTM parameters.
 */
export function getSavedUTMs() {
  if (!IS_BROWSER) return {};
  try {
    const raw = localStorage.getItem('0machine_utm');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Build an outbound URL to app.0machine.com preserving non-PII campaign attribution
 * (utm_source, utm_medium, utm_campaign, utm_content, utm_term, click IDs).
 */
export function buildAppAttributionUrl(baseUrl = 'https://app.0machine.com', extraParams = {}) {
  if (!IS_BROWSER) return baseUrl;
  try {
    captureUTMs();
    const url = new URL(baseUrl);
    const saved = getSavedUTMs();
    ATTRIBUTION_KEYS.forEach((key) => {
      const val = saved[key];
      if (!val) return;
      if (!url.searchParams.has(key)) {
        url.searchParams.set(key, String(val));
      }
    });
    Object.entries(extraParams || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    });
    return url.toString();
  } catch {
    return baseUrl;
  }
}

/**
 * Observe a DOM element once and fire a section-view analytics event when >= 20% visible.
 */
export function observeSectionView(element, eventName, metadata = {}) {
  if (!IS_BROWSER || !element || !eventName) return () => {};
  const dedupeKey = `section_view:${eventName}`;
  if (firedEventsCache.has(dedupeKey)) return () => {};

  if (typeof IntersectionObserver === 'undefined') {
    trackEvent(eventName, metadata, dedupeKey);
    return () => {};
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          trackEvent(eventName, metadata, dedupeKey);
          observer.disconnect();
        }
      });
    },
    { threshold: 0.2 }
  );

  observer.observe(element);
  return () => observer.disconnect();
}

function getSessionId() {
  if (!IS_BROWSER) return null;
  let sessionId = localStorage.getItem('0machine_session_id');
  if (!sessionId) {
    sessionId =
      'sess_' +
      Math.random().toString(36).substring(2, 15) +
      Math.random().toString(36).substring(2, 15);
    localStorage.setItem('0machine_session_id', sessionId);
  }
  return sessionId;
}

function sanitizeMetaPayload(rawObj = {}) {
  const blocked = new Set(['email', 'user_email', 'phone', 'name', 'first_name', 'last_name']);
  const clean = {};
  Object.entries(rawObj || {}).forEach(([k, v]) => {
    if (!blocked.has(k.toLowerCase()) && v !== undefined) {
      clean[k] = v;
    }
  });
  return clean;
}

/**
 * Tracks a page view event.
 */
export async function trackPageView(pagePath, referrerOverride = null) {
  if (!IS_BROWSER) return;
  captureUTMs();
  ensureConversionPixelQueues(false);

  const path = pagePath || window.location.pathname;

  if (window.gtag) {
    window.gtag('event', 'page_view', { page_title: document.title, page_path: path });
  }
  if (window.fbq && window.__0machineLastFbPageView !== path) {
    window.__0machineLastFbPageView = path;
    window.fbq('track', 'PageView');
  }
  if (window.pintrk) {
    window.pintrk('track', 'PageVisit');
  }
  if (window.ttq && typeof window.ttq.page === 'function') {
    window.ttq.page();
  }
  if (window.snaptr) {
    window.snaptr('track', 'PAGE_VIEW');
  }

  const sendToSupabase = async () => {
    try {
      const referrer =
        referrerOverride !== null ? referrerOverride : document.referrer || 'direct';
      const userAgent = navigator.userAgent;
      const sessionId = getSessionId();
      const utms = getSavedUTMs();
      const supabase = await getSupabase();

      await supabase.from('analytics_events').insert({
        event_name: 'pageview',
        page_path: path,
        referrer,
        session_id: sessionId,
        user_agent: userAgent,
        metadata: { ...utms },
      });
    } catch (err) {
      console.warn('Error tracking pageview:', err.message);
    }
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(sendToSupabase, { timeout: 2500 });
  } else {
    setTimeout(sendToSupabase, 1000);
  }
}

/**
 * Tracks a funnel conversion or engagement event across GA4, Google Ads, Meta Pixel,
 * Pinterest, TikTok, Snapchat, and Supabase `analytics_events`.
 */
export async function trackEvent(eventName, metadata = {}, dedupeKey = null) {
  if (!IS_BROWSER) return;

  if (checkAndRecordDedupe(dedupeKey)) return;

  const isHighPriorityConversion =
    eventName === 'subscription_paid' ||
    eventName === 'ai_credits_purchased' ||
    eventName === 'trial_started' ||
    eventName === 'signup_completed' ||
    eventName === 'signup_started' ||
    eventName === 'checkout_started' ||
    eventName === 'checkout_initiated';

  ensureConversionPixelQueues(
    eventName === 'subscription_paid' ||
      eventName === 'ai_credits_purchased' ||
      eventName === 'trial_started'
  );

  const utms = getSavedUTMs();
  const payload = { ...utms, ...metadata };
  const numericValue =
    typeof metadata.value === 'number'
      ? metadata.value
      : typeof metadata.amount === 'number'
      ? metadata.amount
      : 19;
  const currency = String(metadata.currency || 'USD').toUpperCase();
  const fbEventOptions = dedupeKey ? { eventID: String(dedupeKey) } : undefined;

  // 1. GA4 + Optional Direct Google Ads Conversion Action
  if (window.gtag) {
    const isPurchase =
      eventName === 'subscription_paid' || eventName === 'ai_credits_purchased';
    const isCheckout =
      eventName === 'checkout_started' || eventName === 'checkout_initiated';

    if (isPurchase) {
      const txId = metadata.transaction_id || dedupeKey || `tx_${Date.now()}`;
      window.gtag('event', 'purchase', {
        ...payload,
        transaction_id: String(txId),
        value: numericValue,
        currency,
        send_to: GA_TRACKING_ID,
      });
      if (GOOGLE_ADS_PURCHASE_SEND_TO) {
        window.gtag('event', 'conversion', {
          send_to: GOOGLE_ADS_PURCHASE_SEND_TO,
          value: numericValue,
          currency,
          transaction_id: String(txId),
        });
      }
    } else if (isCheckout) {
      window.gtag('event', 'begin_checkout', {
        ...payload,
        value: numericValue,
        currency,
        send_to: GA_TRACKING_ID,
      });
    } else if (eventName === 'signup_completed') {
      window.gtag('event', 'sign_up', {
        ...payload,
        method: metadata.method || 'email',
        send_to: GA_TRACKING_ID,
      });
    } else {
      window.gtag('event', eventName, { ...payload, send_to: GA_TRACKING_ID });
    }
  }

  // 2. Meta Pixel (Standard Event Mapping + eventID Deduplication, zero PII)
  if (window.fbq) {
    const metaPayload = sanitizeMetaPayload(payload);
    if (eventName === 'signup_completed') {
      window.fbq('track', 'CompleteRegistration', metaPayload, fbEventOptions);
    } else if (eventName === 'signup_started') {
      window.fbq('track', 'Lead', metaPayload, fbEventOptions);
    } else if (eventName === 'pricing_section_view') {
      window.fbq(
        'track',
        'ViewContent',
        {
          content_name: 'pricing_section',
          content_category: 'saas_plans',
          ...metaPayload,
        },
        fbEventOptions
      );
    } else if (eventName === 'pro_feature_viewed') {
      window.fbq(
        'track',
        'ViewContent',
        {
          content_name: metadata.feature || 'pro_feature',
        },
        fbEventOptions
      );
    } else if (eventName === 'checkout_started' || eventName === 'checkout_initiated') {
      window.fbq(
        'track',
        'InitiateCheckout',
        {
          ...metaPayload,
          value: numericValue,
          currency,
        },
        fbEventOptions
      );
    } else if (eventName === 'trial_started') {
      window.fbq(
        'track',
        'StartTrial',
        {
          value: 0,
          currency,
          predicted_ltv: 19,
          content_name: metadata.plan || 'pro',
        },
        fbEventOptions
      );
    } else if (eventName === 'subscription_paid' || eventName === 'ai_credits_purchased') {
      window.fbq(
        'track',
        'Purchase',
        {
          value: numericValue,
          currency,
          content_name:
            metadata.plan || metadata.packageId || '0machine_pro_subscription',
          content_type: 'product',
        },
        fbEventOptions
      );
    } else {
      window.fbq('trackCustom', eventName, metaPayload, fbEventOptions);
    }
  }

  // 3. Pinterest Tag
  if (window.pintrk) {
    if (eventName === 'signup_completed') {
      window.pintrk('track', 'Signup', payload);
    } else if (eventName === 'checkout_started' || eventName === 'checkout_initiated') {
      window.pintrk('track', 'Checkout', payload);
    } else if (eventName === 'subscription_paid' || eventName === 'ai_credits_purchased') {
      window.pintrk('track', 'Purchase', { value: numericValue, currency });
    } else {
      window.pintrk('track', 'PageVisit', payload);
    }
  }

  // 4. TikTok Pixel
  if (window.ttq && typeof window.ttq.track === 'function') {
    if (eventName === 'signup_completed') {
      window.ttq.track('CompleteRegistration', payload);
    } else if (eventName === 'pro_feature_viewed') {
      window.ttq.track('ViewContent', { content_name: metadata.feature || 'pro_feature' });
    } else if (eventName === 'checkout_started' || eventName === 'checkout_initiated') {
      window.ttq.track('InitiateCheckout', payload);
    } else if (eventName === 'subscription_paid' || eventName === 'ai_credits_purchased') {
      window.ttq.track('CompletePayment', { value: numericValue, currency });
    }
  }

  // 5. Snapchat Pixel
  if (window.snaptr) {
    if (eventName === 'signup_completed') {
      window.snaptr('track', 'SIGN_UP', payload);
    } else if (eventName === 'pro_feature_viewed') {
      window.snaptr('track', 'VIEW_CONTENT', payload);
    } else if (eventName === 'checkout_started' || eventName === 'checkout_initiated') {
      window.snaptr('track', 'START_CHECKOUT', payload);
    } else if (eventName === 'subscription_paid' || eventName === 'ai_credits_purchased') {
      window.snaptr('track', 'PURCHASE', { price: numericValue, currency });
    }
  }

  // 6. Supabase DB Logging (Immediate for critical conversions so redirects never abort insert)
  const logToDb = async () => {
    try {
      const pagePath = window.location.pathname;
      const referrer = document.referrer || 'direct';
      const userAgent = navigator.userAgent;
      const sessionId = getSessionId();
      const supabase = await getSupabase();

      await supabase.from('analytics_events').insert({
        event_name: eventName,
        page_path: pagePath,
        referrer,
        session_id: sessionId,
        user_agent: userAgent,
        metadata: payload,
      });
    } catch (err) {
      console.warn(`Failed to track event ${eventName}:`, err.message);
    }
  };

  if (isHighPriorityConversion) {
    await logToDb();
  } else if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(logToDb, { timeout: 2500 });
  } else {
    setTimeout(logToDb, 1000);
  }
}
