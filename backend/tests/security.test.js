import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, it, mock } from 'node:test';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { v2 as cloudinary } from 'cloudinary';
import { generateApplicantResumePdf } from '../utils/pdfGenerator.js';

// Isolated test process. Do not load project credentials or open any database connections.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jb-security-'));
const useCloud = process.env.JB_TEST_CV_PROVIDER === 'cloudinary';
const uploads = path.join(root, useCloud ? 'jb-talent-cv-temp' : 'uploads');
Object.assign(process.env, {
  NODE_ENV: 'test',
  TMPDIR: root, TEMP: root, TMP: root,
  JB_ENV_FILES: path.join(root, 'no-env'),
  JB_UPLOADS_DIR: path.join(root, 'uploads'),
  DATABASE_URL: '',
  TEST_DATABASE_URL: 'postgres://127.0.0.1/jb_mock_test',
  TEST_DATABASE_ALLOWED_HOSTS: '127.0.0.1',
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: bcrypt.hashSync(randomBytes(16).toString('hex'), 4),
  TOKEN_SECRET: randomBytes(32).toString('hex'),
  CV_STORAGE_PROVIDER: useCloud ? 'cloudinary' : 'local',
  CLOUDINARY_CLOUD_NAME: 'mock', CLOUDINARY_API_KEY: 'mock', CLOUDINARY_API_SECRET: 'mock',
  CLOUDINARY_CV_FOLDER: 'mock',
});
after(() => fs.rmSync(root, { recursive: true, force: true }));

const rows = new Map();
mock.method(pg.Pool.prototype, 'connect', () => assert.fail('No database connections allowed'));
const query = mock.method(pg.Pool.prototype, 'query', async (sql, values) => {
  if (sql.text === 'SELECT jb_assert_schema_v1() AS ready') return { rows: [{ ready: true }] };
  if (sql.startsWith('INSERT INTO applications')) {
    const columns = sql.split('(')[1].split(')')[0].split(',').map((key) => key.trim());
    const row = Object.fromEntries(columns.map((key, i) => [key, values[i]]));
    rows.set(row.id, row);
  } else if (sql.startsWith('UPDATE applications SET')) {
    rows.get(values[0]).cv_url = values.at(-1);
  } else {
    assert.match(sql, /^SELECT \* FROM applications WHERE id/);
  }
  return { rows: [rows.get(values[0])] };
});

const objects = new Map();
const upload = mock.method(cloudinary.uploader, 'upload', async (file, options) => {
  assert.equal(options.type, 'authenticated');
  const id = 'mock/' + options.public_id;
  objects.set(id, fs.readFileSync(file));
  return { public_id: id, type: 'authenticated', resource_type: 'raw' };
});
mock.method(cloudinary.uploader, 'destroy', () => assert.fail('Unexpected asset deletion'));
mock.method(cloudinary, 'url', (id, options) => {
  assert.equal(options.sign_url, true);
  assert.equal(options.type, 'authenticated');
  return 'https://example.invalid/' + id;
});
// The storage adapter captures its fetch implementation when routes load.
const request = globalThis.fetch;
const delivery = mock.method(globalThis, 'fetch', async (url) =>
  new Response(objects.get(new URL(url).pathname.slice(1))));
const { createApp } = await import('../app.js');
const { createAdminSession, validateServerConfig } = await import('../middleware/auth.js');
const pdf = generateApplicantResumePdf({ fullName: 'Mock CV' });

async function serve(t, origins = '', proxies = '') {
  process.env.CORS_ALLOWED_ORIGINS = origins;
  process.env.TRUSTED_PROXY_IPS = proxies;
  const app = createApp({ serveClientDist: false });
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return 'http://127.0.0.1:' + server.address().port;
}

function application(data, name = 'resume.pdf', type = 'application/pdf', field = 'resume') {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    fullName: 'Example Candidate', email: 'candidate@example.test', phone: '123456789',
    country: 'Sri Lanka', city: 'Colombo', preferredLocation: 'Kandy', position: 'Assistant',
    currentJobTitle: 'Analyst', experienceYears: '1', education: 'Graduate',
    expectedSalary: 'Negotiable', coverLetter: 'I am applying for the advertised role.',
    skills: 'Writing', privacyConsent: 'true', jobId: 'general',
  })) form.append(key, value);
  form.append(field, new Blob([data], { type }), name);
  return form;
}

it('allows same-origin and originless calls with an empty allowlist', async (t) => {
  const base = await serve(t);
  for (const headers of [{}, { Origin: base }]) {
    const res = await request(base + '/api/health', { headers });
    assert.equal(res.status, 200);
    assert.equal(res.headers.has('access-control-allow-origin'), false);
  }
});

it('fails health checks without exposing database errors and recovers on the next probe', async (t) => {
  const base = await serve(t);
  query.mock.mockImplementationOnce(async () => { throw new Error('Test connection failed with private diagnostics'); });
  const failed = await request(base + '/api/health');
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { status: 'unavailable' });
  assert.equal((await request(base + '/api/health')).status, 200);
});

it('accepts only configured credentialed origins and preflight requests', async (t) => {
  const base = await serve(t, 'https://jobs.example.test, http://localhost:5173');
  for (const origin of ['https://jobs.example.test', 'http://localhost:5173']) {
    const res = await request(base + '/api/applications', {
      method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
    });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), origin);
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
    assert.equal(res.headers.has('ratelimit'), false);
  }
  const regular = await request(base + '/api/health', { headers: { Origin: 'https://jobs.example.test' } });
  assert.equal(regular.headers.get('access-control-allow-origin'), 'https://jobs.example.test');
});

it('denies unlisted, null, lookalike and wrong-protocol origins before uploads', async (t) => {
  const base = await serve(t, 'https://jobs.example.test');
  const before = query.mock.callCount();
  for (const origin of ['null', 'http://localhost:5173', 'https://jobs.example.test.evil.test',
    'http://jobs.example.test', base.replace('http:', 'https:')]) {
    const res = await request(base + '/api/applications', {
      method: 'POST', headers: { Origin: origin, 'X-Forwarded-Proto': 'https' }, body: application(pdf),
    });
    assert.equal(res.status, 403);
    assert.equal(res.headers.has('access-control-allow-origin'), false);
  }
  const denied = await request(base + '/api/admin/jobs', {
    method: 'OPTIONS', headers: { Origin: 'https://untrusted.test', 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.has('access-control-allow-credentials'), false);
  assert.equal(query.mock.callCount(), before);
  assert.equal(upload.mock.callCount(), 0);
});

it('recognizes HTTPS only through the configured immediate proxy', async (t) => {
  const base = await serve(t, '', '127.0.0.1');
  const res = await request(base + '/api/health', {
    headers: { Origin: base.replace('http:', 'https:'), 'X-Forwarded-Proto': 'https' },
  });
  assert.equal(res.status, 200);
});

it('refuses wildcard origin and blanket proxy configurations', () => {
  process.env.CORS_ALLOWED_ORIGINS = 'https://*.example.test';
  assert.throws(() => createApp(), /CORS_ALLOWED_ORIGINS/);
  process.env.CORS_ALLOWED_ORIGINS = '';
  process.env.TRUSTED_PROXY_IPS = 'true';
  assert.throws(() => createApp(), /TRUSTED_PROXY_IPS/);
});

it('limits public calls per client and ignores spoofed forwarding from direct peers', async (t) => {
  const base = await serve(t);
  for (let i = 1; i <= 120; i++) {
    const res = await request(base + '/api/health', { headers: { 'X-Forwarded-For': '192.0.2.' + i } });
    assert.equal(res.status, 200);
    await res.text();
  }
  const res = await request(base + '/api/jobs');
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get('retry-after')) > 0);
  assert.equal((await request(base + '/api/admin/session')).status, 200);
});

it('limits submissions before parsing and uses only the rightmost forwarded client', async (t) => {
  const base = await serve(t, '', '127.0.0.1');
  const post = (ip, body) => request(base + '/api/applications', {
    method: 'POST', headers: { 'X-Forwarded-For': ip }, body,
  });
  for (let i = 1; i <= 12; i++) {
    assert.equal((await post('192.0.2.' + i + ', 198.51.100.1')).status, 400);
  }
  const before = query.mock.callCount();
  const blocked = await post('198.51.100.1', application(pdf));
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal(query.mock.callCount(), before);
  assert.equal(fs.existsSync(uploads), false);
  assert.equal((await post('198.51.100.2')).status, 400);
  assert.equal((await request(base + '/api/health')).status, 200);
});

it('groups IPv6 addresses within one /64 without blocking a different network', async (t) => {
  const base = await serve(t, '', '127.0.0.1');
  const post = (ip) => request(base + '/api/applications', {
    method: 'POST', headers: { 'X-Forwarded-For': ip },
  });
  for (let i = 1; i <= 12; i++) assert.equal((await post('2001:db8::' + i)).status, 400);
  assert.equal((await post('2001:db8::ff')).status, 429);
  assert.equal((await post('2001:db8:0:1::1')).status, 400);
});

it('rejects spoofed or invalid documents and removes all rejected files before persistence', async (t) => {
  const base = await serve(t);
  const two = application(pdf);
  two.append('cv', new Blob([pdf], { type: 'application/pdf' }), 'second.pdf');
  const before = query.mock.callCount();
  for (const body of [application(''), application('%PDF-1.4\n%%EOF'), application('fake'),
    application(pdf.subarray(0, 300)), application(pdf, 'cv.doc', 'application/msword'),
    application(pdf, 'cv.pdf', 'application/msword'), application(pdf, 'cv.exe'),
    application('PK\x03\x04fake', 'cv.docx', 'application/octet-stream'), two]) {
    const res = await request(base + '/api/applications', { method: 'POST', body });
    assert.equal(res.status, 400);
    assert.deepEqual(fs.readdirSync(uploads), []);
  }
  assert.equal(query.mock.callCount(), before);
  assert.equal(upload.mock.callCount(), 0);
});

it('enforces the inclusive 5 MiB boundary and serves bytes only to an administrator', async (t) => {
  const base = await serve(t);
  const post = (body) => request(base + '/api/applications', { method: 'POST', body });
  const size = 5 * 1024 * 1024;
  const end = pdf.indexOf('startxref');
  const exact = Buffer.concat([pdf.subarray(0, end), Buffer.alloc(size - pdf.length, 32), pdf.subarray(end)]);
  const over = await post(application(Buffer.concat([exact, Buffer.from('\n')])));
  assert.equal(over.status, 400);
  assert.match((await over.json()).error, /5 MB/);
  assert.deepEqual(fs.readdirSync(uploads), []);
  const res = await post(application(exact, 'CV.PDF', 'application/octet-stream', 'cv'));
  assert.equal(res.status, 201);
  const result = await res.json();
  assert.doesNotMatch(JSON.stringify(result), /cv_url|cv_path|resumeStoredName|cloudinary|https:|\/api\/admin/);
  const id = result.application.id;
  assert.equal(result.application.cv_size, size);
  assert.match(rows.get(id).cv_stored_name, useCloud ? /^cloudinary-authenticated:/ : /^cv-.*\.pdf$/);
  assert.equal(fs.readdirSync(uploads).length, useCloud ? 0 : 1);
  const url = base + '/api/admin/applications/' + id + '/cv';
  assert.equal((await request(url)).status, 401);
  assert.equal(delivery.mock.callCount(), 0);
  const { token } = createAdminSession(validateServerConfig());
  const download = await request(url, { headers: { Cookie: 'jb_admin=' + token } });
  assert.equal(download.status, 200);
  assert.match(download.headers.get('content-disposition'), /attachment/i);
  assert.equal(download.headers.has('location'), false);
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), exact);
  assert.equal(delivery.mock.callCount(), useCloud ? 1 : 0);
});
