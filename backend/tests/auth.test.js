import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { beforeEach, it, mock } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pg from 'pg';

const password = ' ' + randomBytes(18).toString('hex') + ' ';
const secret = randomBytes(32).toString('hex');
Object.assign(process.env, {
  NODE_ENV: 'test',
  JB_ENV_FILES: 'no-env-' + randomUUID(),
  CV_STORAGE_PROVIDER: 'local',
  DATABASE_URL: '',
  TEST_DATABASE_URL: 'postgres://127.0.0.1/jb_auth_test',
  TEST_DATABASE_ALLOWED_HOSTS: '127.0.0.1',
  ADMIN_PASSWORD_HASH: bcrypt.hashSync(password, 4),
  TOKEN_SECRET: secret,
  CORS_ALLOWED_ORIGINS: 'https://portal.example.test',
  TRUSTED_PROXY_IPS: '127.0.0.1',
});

mock.method(pg.Pool.prototype, 'connect', () => assert.fail('Unexpected database connection'));
const query = mock.method(pg.Pool.prototype, 'query', async () => ({ rows: [], rowCount: 1 }));
const { createApp } = await import('../app.js');
let base, email;
beforeEach(async (t) => {
  email = process.env.ADMIN_EMAIL = randomUUID() + '@example.test';
  query.mock.resetCalls();
  const server = createApp({ serveClientDist: false }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port + '/api/admin';
  t.after(() => new Promise((resolve) => server.close(resolve)));
});

function login(body = { email, password }, headers = {}) {
  return fetch(base + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

async function signIn(headers) {
  const response = await login({ email: '  ' + email.toUpperCase() + '  ', password }, headers);
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie');
  const data = await response.json();
  return { cookie, Cookie: cookie.split(';')[0], data };
}

function adminRequest(route, method, Cookie, proof, extra = {}) {
  const headers = { Cookie, ...extra };
  if (proof !== undefined) headers['X-CSRF-Token'] = proof;
  return fetch(base + route, { method, headers });
}

it('returns only public profile and CSRF proof, with a secure eight-hour session cookie', async () => {
  const { data, Cookie, cookie } = await signIn();
  assert.deepEqual(Object.keys(data).sort(), ['admin', 'csrfToken']);
  assert.deepEqual(Object.keys(data.admin).sort(), ['email', 'name', 'role']);
  assert.equal(data.admin.email, email);
  assert.equal(data.admin.role, 'superadmin');
  assert.match(data.csrfToken, /^[\w-]{43}$/);
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=28800']) {
    assert.ok(cookie.includes(flag));
  }
  const session = await adminRequest('/session', 'GET', Cookie);
  assert.match(session.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await session.json(), data);
  const me = await adminRequest('/me', 'GET', Cookie);
  assert.deepEqual(await me.json(), { admin: data.admin });
  assert.equal(query.mock.callCount(), 0);
});

it('rejects a wrong password and unknown account identically without setting cookies', async () => {
  const wrong = await login({ email, password: 'incorrect' });
  const unknown = await login({ email: 'other@example.test', password });
  for (const res of [wrong, unknown]) {
    assert.equal(res.status, 401);
    assert.equal(res.headers.has('set-cookie'), false);
  }
  assert.deepEqual(await wrong.json(), await unknown.json());
});

it('rejects cross-origin login and ordinary form posts while allowing trusted JSON login', async () => {
  assert.equal((await login(undefined, { Origin: 'https://untrusted.example.test' })).status, 403);
  const form = await fetch(base + '/login', { method: 'POST', body: new URLSearchParams({ email, password }) });
  assert.equal(form.status, 415);
  const res = await login(undefined, { Origin: 'https://portal.example.test' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://portal.example.test');
});

it('requires the session CSRF header on every administrator write, including aliases and logout', async () => {
  const a = await signIn();
  const b = await signIn();
  for (const [method, route] of [
    ['POST', '/jobs'], ['PUT', '/jobs/1'], ['DELETE', '/jobs/1'],
    ['PATCH', '/applications/1/status'], ['PATCH', '/applicants/1/status'], ['POST', '/logout'],
  ]) {
    for (const proof of [undefined, 'invalid', b.data.csrfToken]) {
      const res = await adminRequest(route, method, a.Cookie, proof);
      assert.equal(res.status, 403);
      assert.equal(res.headers.has('set-cookie'), false);
    }
  }
  assert.equal(query.mock.callCount(), 0);
  assert.equal((await adminRequest('/me', 'GET', a.Cookie)).status, 200);
  assert.equal((await adminRequest('/jobs/1', 'DELETE', a.Cookie, a.data.csrfToken)).status, 200);
  assert.equal(query.mock.callCount(), 1);
});

it('rejects untrusted origins even with proof and supports trusted CSRF preflight', async () => {
  const { Cookie, data } = await signIn();
  const rejected = await adminRequest('/logout', 'POST', Cookie, data.csrfToken, { Origin: 'null' });
  assert.equal(rejected.status, 403);
  const preflight = await fetch(base + '/jobs/1', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://portal.example.test', 'Access-Control-Request-Method': 'DELETE',
      'Access-Control-Request-Headers': 'X-CSRF-Token',
    },
  });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('access-control-allow-headers'), /x-csrf-token/i);
});

it('revokes a copied cookie on logout while preserving a separate login', async () => {
  const a = await signIn();
  const b = await signIn();
  const logout = await adminRequest('/logout', 'POST', a.Cookie, a.data.csrfToken);
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /^jb_admin=;.*Expires=.*1970.*HttpOnly.*Secure.*SameSite=Lax/);
  assert.equal((await adminRequest('/me', 'GET', a.Cookie)).status, 401);
  assert.equal((await adminRequest('/jobs/1', 'DELETE', a.Cookie, a.data.csrfToken)).status, 401);
  assert.deepEqual(await (await adminRequest('/session', 'GET', a.Cookie)).json(), { admin: null });
  assert.equal((await adminRequest('/me', 'GET', b.Cookie)).status, 200);
  assert.equal(query.mock.callCount(), 0);
});

it('rotates session and CSRF proof on a new login from the same browser', async () => {
  const a = await signIn();
  const b = await signIn({ Cookie: a.Cookie });
  assert.ok(a.data.csrfToken !== b.data.csrfToken);
  assert.equal((await adminRequest('/me', 'GET', a.Cookie)).status, 401);
  assert.equal((await adminRequest('/logout', 'POST', b.Cookie, a.data.csrfToken)).status, 403);
});

it('denies expired sessions', async (t) => {
  const { Cookie } = await signIn();
  const later = Date.now() + 8 * 60 * 60 * 1000;
  t.mock.method(Date, 'now', () => later);
  assert.equal((await adminRequest('/me', 'GET', Cookie)).status, 401);
});

it('rejects invalid claims, unexpected algorithms, unknown sessions and bearer-only requests', async () => {
  const { Cookie } = await signIn();
  const token = Cookie.slice('jb_admin='.length);
  const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
  assert.equal(claims.exp - claims.iat, 28800);
  assert.equal(claims.role, 'superadmin');
  assert.equal(claims.sub, email);
  assert.equal(claims.aud, 'jb-talent-admin');
  assert.equal(claims.iss, 'jb-talent-api');
  assert.ok(claims.jti);
  for (const patch of [
    { role: 'user' }, { role: undefined }, { sub: 'other' }, { email: 'other' },
    { iss: 'other' }, { aud: 'other' }, { jti: randomUUID() }, { jti: undefined },
    { exp: claims.exp + 1 }, { iat: claims.iat + 300, exp: claims.exp + 300 },
  ]) {
    const sample = jwt.sign({ ...claims, ...patch }, secret);
    assert.equal((await adminRequest('/me', 'GET', 'jb_admin=' + sample)).status, 401);
  }
  const noExpiry = { ...claims };
  delete noExpiry.exp;
  for (const sample of [
    jwt.sign(noExpiry, secret), jwt.sign(claims, secret, { noTimestamp: true }),
    jwt.sign(claims, secret, { algorithm: 'HS384' }), jwt.sign(claims, randomBytes(32)),
  ]) assert.equal((await adminRequest('/me', 'GET', 'jb_admin=' + sample)).status, 401);
  assert.equal((await fetch(base + '/me', { headers: { Authorization: 'Bearer ' + token } })).status, 401);
});

it('limits normalized accounts across IP addresses and expires the limit automatically', async (t) => {
  for (let i = 0; i < 5; i++) {
    const res = await login({ email: i % 2 ? email : ' ' + email.toUpperCase(), password: 'wrong' },
      { 'X-Forwarded-For': '192.0.2.' + (i + 1) });
    assert.equal(res.status, 401);
  }
  const blocked = await login(undefined, { 'X-Forwarded-For': '192.0.2.99' });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  const later = Date.now() + 15 * 60_000 + 1;
  t.mock.method(Date, 'now', () => later);
  assert.equal((await login()).status, 200);
});

it('resets account failures after successful authentication', async () => {
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 4; i++) assert.equal((await login({ email, password: 'wrong' })).status, 401);
    assert.equal((await login()).status, 200);
  }
});

it('keeps a full 15-minute lockout after the fifth failure without extending it on retries', async (t) => {
  const start = Date.now();
  let now = start;
  t.mock.method(Date, 'now', () => now);
  for (let i = 0; i < 4; i++) assert.equal((await login({ email, password: 'wrong' })).status, 401);
  now = start + 14 * 60_000;
  assert.equal((await login({ email, password: 'wrong' })).status, 401);
  now = start + 28 * 60_000;
  const blocked = await login();
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '60');
  now = start + 29 * 60_000;
  assert.equal((await login()).status, 200);
});

it('limits one IP across different accounts, isolates other clients and automatically expires', async (t) => {
  const headers = { 'X-Forwarded-For': '192.0.2.18' };
  for (let i = 0; i < 20; i++) {
    const res = await login({ email: 'unknown-' + i + '@example.test', password: 'wrong' }, headers);
    assert.equal(res.status, 401);
  }
  const blocked = await login(undefined, headers);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await login(undefined, { 'X-Forwarded-For': '192.0.2.19' })).status, 200);
  const later = Date.now() + 15 * 60_000 + 1;
  t.mock.method(Date, 'now', () => later);
  assert.equal((await login(undefined, headers)).status, 200);
});

it('applies Helmet and restrictive CSP to successful and denied responses', async () => {
  for (const path of ['/session', '/me']) {
    const { headers } = await fetch(base + path);
    const csp = headers.get('content-security-policy');
    for (const rule of ["script-src 'self'", "object-src 'none'", "frame-ancestors 'none'",
      "base-uri 'none'", "connect-src 'self'", "form-action 'self'"]) assert.ok(csp.includes(rule));
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|upgrade-insecure-requests/);
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('x-frame-options'), 'DENY');
    assert.equal(headers.get('referrer-policy'), 'no-referrer');
    assert.equal(headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=()');
    assert.equal(headers.get('x-powered-by'), null);
    assert.equal(headers.get('strict-transport-security'), null);
    assert.match(headers.get('cache-control'), /no-store/);
  }
});

it('enables production HSTS and HTTPS upgrades', async (t) => {
  // Database and storage modules were already initialized with local-only test settings.
  let app;
  try {
    process.env.NODE_ENV = 'production';
    app = createApp({ serveClientDist: false });
  } finally {
    process.env.NODE_ENV = 'test';
  }
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const { headers } = await fetch('http://127.0.0.1:' + server.address().port + '/api/health');
  assert.match(headers.get('content-security-policy'), /upgrade-insecure-requests/);
  assert.equal(headers.get('strict-transport-security'), 'max-age=31536000');
});
