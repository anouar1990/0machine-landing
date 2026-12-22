import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHUNK_SIZE,
  clearAllSharedAuthCookies,
  createSharedAuthStorage,
  hasPossibleAuthSession,
  resolveCookieDomain,
} from '../app/lib/shared-auth-storage.js';
import {
  LOCAL_DEFAULT_WORKSPACE_URL,
  PRODUCTION_WORKSPACE_URL,
  buildWorkspaceDestinationUrl,
  resolveWorkspaceBaseUrl,
} from '../app/lib/workspace-url.js';

function createFakeCookieDocument() {
  const jar = new Map();
  const writes = [];
  return {
    jar,
    writes,
    get cookie() {
      return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(header) {
      writes.push(header);
      const parts = header.split(';').map((s) => s.trim());
      const eq = parts[0].indexOf('=');
      const name = parts[0].slice(0, eq);
      const value = parts[0].slice(eq + 1);
      const maxAgePart = parts.find((p) => p.toLowerCase().startsWith('max-age='));
      const maxAge = maxAgePart ? Number(maxAgePart.split('=')[1]) : undefined;
      if (maxAge === 0) {
        jar.delete(name);
      } else {
        jar.set(name, value);
      }
    },
  };
}

function createFakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(idx) {
      return [...map.keys()][idx] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

test('resolveCookieDomain scopes strictly to .0machine.com on apex and subdomains', () => {
  assert.equal(resolveCookieDomain('0machine.com'), '.0machine.com');
  assert.equal(resolveCookieDomain('www.0machine.com'), '.0machine.com');
  assert.equal(resolveCookieDomain('app.0machine.com'), '.0machine.com');
  assert.equal(resolveCookieDomain('staging.0machine.com'), '.0machine.com');
  assert.equal(resolveCookieDomain('localhost'), null);
  assert.equal(resolveCookieDomain('127.0.0.1'), null);
  assert.equal(resolveCookieDomain('0machine-landing.vercel.app'), null);
  assert.equal(resolveCookieDomain('evil0machine.com'), null);
  assert.equal(resolveCookieDomain(''), null);
});

test('createSharedAuthStorage writes Domain=.0machine.com + Secure + SameSite=Lax on https www.0machine.com', () => {
  const doc = createFakeCookieDocument();
  const ls = createFakeStorage();
  const storage = createSharedAuthStorage({
    getDocument: () => doc,
    getLocation: () => ({ hostname: 'www.0machine.com', protocol: 'https:' }),
    getLocalStorage: () => ls,
  });

  const payload = JSON.stringify({ access_token: 'abc', refresh_token: 'xyz' });
  storage.setItem('sb-kfydsuuelaxaffntdjxh-auth-token', payload);

  const firstWrite = doc.writes[0];
  assert.match(firstWrite, /Domain=\.0machine\.com/);
  assert.match(firstWrite, /SameSite=Lax/);
  assert.match(firstWrite, /Secure/);
  assert.match(firstWrite, /Path=\//);
  assert.equal(storage.getItem('sb-kfydsuuelaxaffntdjxh-auth-token'), payload);
});

test('createSharedAuthStorage chunks 7KB+ JWT sessions and cleans stale chunks on shrink', () => {
  const doc = createFakeCookieDocument();
  const ls = createFakeStorage();
  const storage = createSharedAuthStorage({
    getDocument: () => doc,
    getLocation: () => ({ hostname: 'localhost', protocol: 'http:' }),
    getLocalStorage: () => ls,
  });

  const largePayload = JSON.stringify({ token: 'A'.repeat(7200), user: { email: 'demo@example.com' } });
  const encodedLen = encodeURIComponent(largePayload).length;
  assert.ok(encodedLen > CHUNK_SIZE * 2, 'payload should span 3+ chunks');

  storage.setItem('sb-aokqgkwlbnxclrnawtja-auth-token', largePayload);
  assert.equal(doc.jar.has('sb-aokqgkwlbnxclrnawtja-auth-token'), false);
  assert.equal(doc.jar.has('sb-aokqgkwlbnxclrnawtja-auth-token.0'), true);
  assert.equal(doc.jar.has('sb-aokqgkwlbnxclrnawtja-auth-token.1'), true);
  assert.equal(doc.jar.has('sb-aokqgkwlbnxclrnawtja-auth-token.2'), true);
  assert.equal(doc.writes[0].includes('Domain='), false);
  assert.equal(doc.writes[0].includes('Secure'), false);

  assert.equal(storage.getItem('sb-aokqgkwlbnxclrnawtja-auth-token'), largePayload);

  // Shrink back to single cookie and ensure chunks are cleared
  const smallPayload = JSON.stringify({ token: 'small' });
  storage.setItem('sb-aokqgkwlbnxclrnawtja-auth-token', smallPayload);
  assert.equal(doc.jar.has('sb-aokqgkwlbnxclrnawtja-auth-token'), true);
  assert.equal(doc.jar.has('sb-aokqgkwlbnxclrnawtja-auth-token.0'), false);
  assert.equal(doc.jar.has('sb-aokqgkwlbnxclrnawtja-auth-token.1'), false);
  assert.equal(storage.getItem('sb-aokqgkwlbnxclrnawtja-auth-token'), smallPayload);
});

test('createSharedAuthStorage performs one-time localStorage -> cookie migration', () => {
  const doc = createFakeCookieDocument();
  const legacySession = JSON.stringify({ access_token: 'legacy-token' });
  const ls = createFakeStorage({ 'sb-aokqgkwlbnxclrnawtja-auth-token': legacySession });
  const storage = createSharedAuthStorage({
    getDocument: () => doc,
    getLocation: () => ({ hostname: 'app.0machine.com', protocol: 'https:' }),
    getLocalStorage: () => ls,
  });

  assert.equal(storage.getItem('sb-aokqgkwlbnxclrnawtja-auth-token'), legacySession);
  assert.equal(doc.jar.has('sb-aokqgkwlbnxclrnawtja-auth-token'), true);
});

test('removeItem and clearAllSharedAuthCookies expire both domain and host-only cookies plus localStorage', () => {
  const doc = createFakeCookieDocument();
  const ls = createFakeStorage({ '0machine_conv_signup_1': 'keep-me' });
  const storage = createSharedAuthStorage({
    getDocument: () => doc,
    getLocation: () => ({ hostname: 'www.0machine.com', protocol: 'https:' }),
    getLocalStorage: () => ls,
  });

  const largePayload = 'Z'.repeat(4200);
  storage.setItem('sb-aokqgkwlbnxclrnawtja-auth-token', largePayload);
  assert.ok(doc.jar.size >= 2);
  assert.equal(hasPossibleAuthSession({ cookieString: doc.cookie, storage: ls }), true);

  storage.removeItem('sb-aokqgkwlbnxclrnawtja-auth-token');
  assert.deepEqual([...doc.jar.keys()], ['0machine_auth_signed_out']);
  assert.equal(doc.jar.get('0machine_auth_signed_out'), '1');
  assert.equal(ls.getItem('sb-aokqgkwlbnxclrnawtja-auth-token'), null);
  assert.equal(ls.getItem('0machine_conv_signup_1'), 'keep-me');
  assert.equal(hasPossibleAuthSession({ cookieString: doc.cookie, storage: ls }), false);

  const expiredWrites = doc.writes.filter((w) => w.includes('Max-Age=0'));
  assert.ok(expiredWrites.some((w) => !w.includes('Domain=')), 'expires host-only variant');
  assert.ok(expiredWrites.some((w) => w.includes('Domain=.0machine.com')), 'expires domain variant');

  // Also test clearAllSharedAuthCookies
  storage.setItem('sb-aokqgkwlbnxclrnawtja-auth-token', 'token-value');
  clearAllSharedAuthCookies({
    getDocument: () => doc,
    getLocation: () => ({ hostname: 'www.0machine.com', protocol: 'https:' }),
    getLocalStorage: () => ls,
  });
  assert.deepEqual([...doc.jar.keys()], ['0machine_auth_signed_out']);
  assert.equal(doc.jar.get('0machine_auth_signed_out'), '1');
  assert.equal(ls.getItem('0machine_conv_signup_1'), 'keep-me');
});

test('hasPossibleAuthSession returns false for guests with no auth cookies/keys', () => {
  assert.equal(
    hasPossibleAuthSession({
      cookieString: '_ga=GA1.2.123; _fbp=fb.1.456',
      storage: createFakeStorage({ '0machine_utm': '{}' }),
    }),
    false
  );
});

test('resolveWorkspaceBaseUrl and buildWorkspaceDestinationUrl enforce staging isolation and allowlist', () => {
  assert.equal(
    resolveWorkspaceBaseUrl({ hostname: 'localhost', envUrl: '', isStaging: false }),
    LOCAL_DEFAULT_WORKSPACE_URL
  );
  assert.equal(
    resolveWorkspaceBaseUrl({ hostname: 'www.0machine.com', envUrl: '', isStaging: false }),
    PRODUCTION_WORKSPACE_URL
  );
  assert.equal(
    resolveWorkspaceBaseUrl({
      hostname: 'staging.0machine.com',
      envUrl: 'https://staging-app.0machine.com',
      isStaging: true,
    }),
    'https://staging-app.0machine.com'
  );
  assert.throws(
    () =>
      resolveWorkspaceBaseUrl({
        hostname: 'staging.0machine.com',
        envUrl: 'https://app.0machine.com',
        isStaging: true,
      }),
    /Staging isolation violation/
  );

  assert.equal(
    buildWorkspaceDestinationUrl('billing', { baseUrl: 'http://localhost:8085' }),
    'http://localhost:8085/?dest=billing'
  );
  assert.equal(
    buildWorkspaceDestinationUrl('credits', { baseUrl: 'https://app.0machine.com' }),
    'https://app.0machine.com/?dest=credits'
  );
  assert.equal(
    buildWorkspaceDestinationUrl('dashboard', { baseUrl: 'http://localhost:8085', mode: 'signin' }),
    'http://localhost:8085/?dest=dashboard&mode=signin'
  );
  assert.equal(
    buildWorkspaceDestinationUrl('https://evil.example/steal', { baseUrl: 'http://localhost:8085' }),
    'http://localhost:8085/'
  );
});
