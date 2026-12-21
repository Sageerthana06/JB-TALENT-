import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { generateApplicantResumePdf } from '../utils/pdfGenerator.js';
import { prepareApplicationDatabase } from './applicationDatabase.js';

process.env.NODE_ENV = 'test';
if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL is required to run the backend test suite.');
}

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jb-talent-phase2-test-'));
const tempUploadsDir = path.join(tempRoot, 'test-uploads');

process.env.JB_UPLOADS_DIR = tempUploadsDir;
process.env.JB_ENV_FILES = path.join(tempRoot, 'no-env');
process.env.CV_STORAGE_PROVIDER = 'local';
// Disposable fixtures only. No administrator login details are stored in this file.
const testPassword = randomBytes(20).toString('hex');
process.env.ADMIN_EMAIL = randomBytes(8).toString('hex') + '@example.test';
process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync(testPassword, 12);
process.env.TOKEN_SECRET = randomBytes(32).toString('hex');

const { pool, cleanup } = await prepareApplicationDatabase();
const { createApp } = await import('../app.js');
const { createApplicant, createJob, reloadStore, VacancyUnavailableError } = await import('../store/dataStore.js');
const { assertDatabaseReady } = await import('../db.js');
const schema = fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');

let server;
let baseUrl;
let adminHeaders;
let createdJobId;
let createdApplicationId;

function createDummyPdfBlob(content = 'Test Candidate CV Content') {
  const bytes = generateApplicantResumePdf({ fullName: content });
  return new Blob([bytes], { type: 'application/pdf' });
}

function buildApplicationFormData(overrides = {}) {
  const form = new FormData();
  const fields = {
    jobId: 'general',
    fullName: 'Test Candidate One',
    email: 'candidate.one@example.test',
    phone: '+44 7700 900111',
    country: 'United Kingdom',
    city: 'Manchester',
    position: 'Systems Engineer',
    preferredLocation: 'Manchester / Hybrid',
    currentJobTitle: 'Senior Systems Engineer',
    experienceYears: '6',
    education: "Master's Degree / MSc / MA",
    currentSalary: '75000 GBP',
    expectedSalary: '90000 GBP',
    linkedinUrl: 'https://www.linkedin.com/in/test-candidate-one',
    coverLetter:
      'I am applying for this role with six years of production systems engineering delivery experience.',
    privacyConsent: 'true',
    skills: JSON.stringify(['TypeScript', 'Node.js', 'Systems Design']),
    ...overrides,
  };

  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null) {
      form.append(k, String(v));
    }
  }
  return form;
}

describe('JB TALENT Backend Phase 2 API Suite (Isolated Test Store)', () => {
  before(async () => {
    await reloadStore();
    const app = createApp({ serveClientDist: false });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await cleanup();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('loads the dedicated test database store', async () => {
    const reloaded = await reloadStore();
    assert(Array.isArray(reloaded.jobs));
    assert(Array.isArray(reloaded.applicants));
  });

  it('returns 200 on health check and empty public jobs/categories with zero dummy jobs', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'ok');

    const jobsRes = await fetch(`${baseUrl}/api/jobs`);
    assert.equal(jobsRes.status, 200);
    const jobsJson = await jobsRes.json();
    assert.deepEqual(jobsJson, { jobs: [], total: 0, categories: [], types: [] });

    const catRes = await fetch(`${baseUrl}/api/jobs/categories`);
    assert.equal(catRes.status, 200);
    const catJson = await catRes.json();
    assert.deepEqual(catJson, { categories: [], totalOpenRoles: 0 });

    const missingJobRes = await fetch(`${baseUrl}/api/jobs/job-101`);
    assert.equal(missingJobRes.status, 404);
  });

  it('enforces admin authentication and rejects unauthorized requests', async () => {
    for (const endpoint of ['dashboard', 'applications', 'applications/1', 'applications/1/status', 'applications/1/cv']) {
      const noAuth = await fetch(`${baseUrl}/api/admin/${endpoint}`, {
        method: endpoint.endsWith('/status') ? 'PATCH' : 'GET',
      });
      assert.equal(noAuth.status, 401);
      assert.match(noAuth.headers.get('cache-control'), /no-store/);
    }

    const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: testPassword + '!' }),
    });
    assert.equal(badLogin.status, 401);

    const wrongEmail = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'other-' + process.env.ADMIN_EMAIL, password: testPassword }),
    });
    assert.equal(wrongEmail.status, 401);
    assert.deepEqual(await wrongEmail.json(), await badLogin.json());
    assert.equal(wrongEmail.headers.get('set-cookie'), null);
    assert.equal(badLogin.headers.get('set-cookie'), null);

    const missingCreds = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: '' }),
    });
    assert.equal(missingCreds.status, 400);

    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: '  ' + process.env.ADMIN_EMAIL.toUpperCase() + '  ',
        password: testPassword,
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.token, undefined);
    assert.ok(loginJson.csrfToken);
    adminHeaders = {
      Cookie: loginRes.headers.get('set-cookie').split(';')[0],
      'X-CSRF-Token': loginJson.csrfToken,
    };

    const meRes = await fetch(`${baseUrl}/api/admin/me`, {
      headers: adminHeaders,
    });
    assert.equal(meRes.status, 200);
    const { admin } = await meRes.json();
    assert.equal(admin.email, process.env.ADMIN_EMAIL);
    assert.equal(admin.role, 'superadmin');
    assert.match(loginRes.headers.get('set-cookie'), /Max-Age=28800/);
  });

  it('returns zeroed admin overview analytics when no records exist', async () => {
    const res = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: adminHeaders,
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.kpis.totalApplications, 0);
    assert.equal(data.kpis.activeJobs, 0);
    assert.deepEqual(data.recentApplicants, []);
    assert.deepEqual(data.analytics.monthlyTrends, []);
    assert.deepEqual(data.analytics.categoryBreakdown, []);
  });

  it('supports admin job creation, retrieval, update, and public visibility', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/admin/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...adminHeaders,
      },
      body: JSON.stringify({ title: 'Incomplete Role' }),
    });
    assert.equal(invalidRes.status, 400);

    const createRes = await fetch(`${baseUrl}/api/admin/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...adminHeaders,
      },
      body: JSON.stringify({
        title: 'Test Platform Architect',
        company: 'Test Corp Ltd',
        location: 'Birmingham, UK',
        category: 'Information Technology',
        type: 'Full-time',
        workMode: 'Hybrid',
        status: 'Active',
        featured: true,
        description: 'Architect scalable internal software systems using clean standards.',
      }),
    });
    assert.equal(createRes.status, 201);
    const createJson = await createRes.json();
    createdJobId = createJson.job.id;
    assert.equal(createJson.job.salary, '');
    assert.equal(createJson.job.experienceLevel, '');

    const publicJobs = await (await fetch(`${baseUrl}/api/jobs`)).json();
    assert.equal(publicJobs.total, 1);
    assert.equal(publicJobs.jobs[0].id, createdJobId);

    const cats = await (await fetch(`${baseUrl}/api/jobs/categories`)).json();
    assert.equal(cats.totalOpenRoles, 1);
    assert.deepEqual(cats.categories, [{ name: 'Information Technology', count: 1 }]);
  });

  it('rejects invalid applications and cleans up uploaded temp files on validation error', async () => {
    // Disallowed file extension (.txt)
    const badExtForm = buildApplicationFormData();
    badExtForm.append('resume', new Blob(['plain text'], { type: 'text/plain' }), 'cv.txt');
    const badExtRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      body: badExtForm,
    });
    assert.equal(badExtRes.status, 400);

    const oversized = buildApplicationFormData();
    oversized.append('resume', new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], { type: 'application/pdf' }), 'too-large.pdf');
    const tooLarge = await fetch(`${baseUrl}/api/applications`, { method: 'POST', body: oversized });
    assert.equal(tooLarge.status, 400);
    assert.match((await tooLarge.json()).error, /5 MB/);

    // Valid PDF but missing privacyConsent & invalid LinkedIn URL -> must reject 400 AND delete temp PDF
    const badFieldsForm = buildApplicationFormData({
      privacyConsent: 'false',
      linkedinUrl: 'https://not-linkedin.example/user',
      coverLetter: 'Too short',
    });
    badFieldsForm.append('resume', createDummyPdfBlob(), 'candidate_cv.pdf');
    const badFieldsRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      body: badFieldsForm,
    });
    assert.equal(badFieldsRes.status, 400);
    const badFieldsJson = await badFieldsRes.json();
    assert.ok(badFieldsJson.errors.privacyConsent);
    assert.ok(badFieldsJson.errors.linkedinUrl);
    assert.ok(badFieldsJson.errors.coverLetter);

    const filesAfterFailure = fs.existsSync(tempUploadsDir) ? fs.readdirSync(tempUploadsDir) : [];
    assert.equal(filesAfterFailure.length, 0);
  });

  it('accepts valid 16-field application with CV upload, protects private paths, and serves admin APIs', async () => {
    const validForm = buildApplicationFormData({
      jobId: createdJobId, languages: 'English, Tamil',
      educationHistory: 'MSc · Example University · Computing · 2020',
      proficiencies: 'TypeScript · Advanced',
    });
    validForm.append('resume', createDummyPdfBlob('Unique PDF Resume Payload'), 'test_candidate_cv.pdf');

    const submitRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      body: validForm,
    });
    assert.equal(submitRes.status, 201);
    const submitJson = await submitRes.json();
    const created = submitJson.application;
    createdApplicationId = created.id;

    assert.match(created.application_reference, /^JBT-\d{4}-[A-F0-9]{6}$/);
    assert.equal(created.full_name, 'Test Candidate One');
    assert.equal(created.position, 'Test Platform Architect');
    assert.equal(created.status, 'New');
    assert.equal(created.cv_filename, 'test_candidate_cv.pdf');
    assert.equal(created.cv_path, undefined);
    assert.equal(created.cv_url, undefined);
    assert.equal(created.resumeStoredName, undefined);
    assert.equal(created.current_salary, undefined);
    assert.equal(created.notes, undefined);

    // Search, position filter, and pagination on GET /api/admin/applications
    const listRes = await fetch(
      `${baseUrl}/api/admin/applications?search=Manchester&status=New&position=${encodeURIComponent('Test Platform Architect')}&page=1&limit=5`,
      { headers: adminHeaders },
    );
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.applications.length, 1);
    assert.equal(listJson.pagination.total, 1);
    assert.equal(listJson.applications[0].cv_path, undefined);
    for (const key of ['notes', 'cover_letter', 'current_salary', 'expected_salary', 'cv_url', 'resumeStoredName']) {
      assert.equal(listJson.applications[0][key], undefined);
    }
    assert.deepEqual(listJson.positions, ['Test Platform Architect']);

    // Detail endpoint GET /api/admin/applications/:id
    const detailRes = await fetch(`${baseUrl}/api/admin/applications/${createdApplicationId}`, {
      headers: adminHeaders,
    });
    assert.equal(detailRes.status, 200);
    const detailJson = await detailRes.json();
    assert.equal(detailJson.application.job_id, createdJobId);
    assert.equal(detailJson.application.position, 'Test Platform Architect');
    assert.equal(detailJson.application.experience_years, 6);
    assert.equal(detailJson.application.languages, 'English, Tamil');
    assert.match(detailJson.application.education_history, /Example University/);
    assert.equal(detailJson.application.proficiencies, 'TypeScript · Advanced');
    assert.equal(detailJson.application.cv_path, undefined);
    assert.equal(detailJson.application.cv_url, undefined);
    assert.equal(detailJson.application.current_salary, '75000 GBP');
    assert.equal(detailJson.application.timeline[0].type, 'submitted');

    // Status update across all 6 statuses + validation error on invalid status
    const badStatusRes = await fetch(
      `${baseUrl}/api/admin/applications/${createdApplicationId}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders,
        },
        body: JSON.stringify({ status: 'UnknownStatus' }),
      },
    );
    assert.equal(badStatusRes.status, 400);

    for (const status of ['Reviewing', 'Shortlisted', 'Interviewed', 'Rejected', 'Hired']) {
      const patchRes = await fetch(
        `${baseUrl}/api/admin/applications/${createdApplicationId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders,
          },
          body: JSON.stringify({ status, notes: `Moved to ${status}` }),
        },
      );
      assert.equal(patchRes.status, 200);
      const patchJson = await patchRes.json();
      assert.equal(patchJson.application.status, status);
    }

    // Secure CV download GET /api/admin/applications/:id/cv
    const cvRes = await fetch(`${baseUrl}/api/admin/applications/${createdApplicationId}/cv`, {
      headers: adminHeaders,
    });
    assert.equal(cvRes.status, 200);
    assert.match(cvRes.headers.get('cache-control'), /no-store/);
    assert.equal(cvRes.headers.get('location'), null);
    assert.equal((await fetch(baseUrl + '/uploads/' + fs.readdirSync(tempUploadsDir)[0])).status, 404);
    assert.match(cvRes.headers.get('content-disposition') || '', /test_candidate_cv\.pdf/i);
    const cvText = await cvRes.text();
    assert.match(cvText, /Unique PDF Resume Payload/);

    // Overview KPIs & CSV export
    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: adminHeaders,
    });
    const overviewJson = await overviewRes.json();
    assert.equal(overviewJson.kpis.totalApplications, 1);
    assert.equal(overviewJson.kpis.hired, 1);
    assert.equal(overviewJson.analytics.monthlyTrends.length, 1);

    const exportRes = await fetch(`${baseUrl}/api/admin/applicants/export`, {
      headers: adminHeaders,
    });
    assert.equal(exportRes.status, 200);
    const csvText = await exportRes.text();
    assert.match(csvText, /Test Candidate One/);

    // Delete job cleanup
    const delJobRes = await fetch(`${baseUrl}/api/admin/jobs/${createdJobId}`, {
      method: 'DELETE',
      headers: adminHeaders,
    });
    assert.equal(delJobRes.status, 200);
  });

  const adminGet = route => fetch(baseUrl + '/api/admin/' + route, { headers: adminHeaders });
  const patch = (body, id = createdApplicationId) => fetch(baseUrl + '/api/admin/applications/' + id + '/status', {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', ...adminHeaders }, body: JSON.stringify(body),
  });

  it('records each decision with the verified actor, ignores no-ops and serializes concurrent decisions', async () => {
    const actor = createHash('sha256').update(process.env.ADMIN_EMAIL).digest('hex');
    const read = async () => (await (await adminGet('applications/' + createdApplicationId)).json()).application;
    const initial = await read();
    assert.deepEqual(initial.timeline.slice(1).map(event => event.to_status),
      ['Reviewing', 'Shortlisted', 'Interviewed', 'Rejected', 'Hired']);
    assert.equal((await patch({ status: 'Hired', notes: 'Notes only' })).status, 200);
    assert.equal((await read()).timeline.length, 6);
    assert.equal((await patch({ status: 'New' })).status, 200);
    const results = await Promise.all([patch({ status: 'Under Review' }), patch({ status: 'Interview' })]);
    assert.deepEqual(results.map(result => result.status), [200, 200]);
    const updated = await read();
    assert.equal(updated.notes, 'Notes only');
    const { rows } = await pool.query(
      'SELECT * FROM application_status_history WHERE application_id = $1 ORDER BY id', [createdApplicationId],
    );
    assert.equal(rows.length, 8);
    let status = 'New';
    for (const row of rows) {
      assert.equal(row.admin_id, actor);
      assert.ok(Number.isFinite(row.changed_at.getTime()));
      assert.equal(row.from_status, status);
      status = row.to_status;
    }
    assert.equal(status, updated.status);
    assert.equal(updated.timeline.length, rows.length + 1);
    assert.equal(updated.timeline.at(-1).admin_id, actor);
    const dashboard = await (await adminGet('dashboard')).json();
    assert.equal(dashboard.kpis.totalApplications, 1);
    assert.equal(dashboard.kpis.interview + dashboard.kpis.underReview, 1);
    assert.equal(dashboard.recentApplicants[0].email, undefined);
    assert.equal(dashboard.recentApplicants[0].cover_letter, undefined);
  });

  it('rolls back the status and notes when PostgreSQL cannot write the audit record', async () => {
    await pool.query("ALTER TABLE application_status_history ADD CONSTRAINT test_failure CHECK (to_status <> 'Hired') NOT VALID");
    try {
      const response = await patch({ status: 'Hired', notes: 'Must roll back' });
      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), { error: 'Unable to update application status.' });
      const { application } = await (await adminGet('applications/' + createdApplicationId)).json();
      assert.notEqual(application.status, 'Hired');
      assert.equal(application.notes, 'Notes only');
      assert.equal(application.timeline.length, 9);
    } finally {
      await pool.query('ALTER TABLE application_status_history DROP CONSTRAINT test_failure');
    }
  });

  it('searches by literal name, email and reference and combines inclusive UTC dates, status, position, sorting and pages', async () => {
    const make = (full_name, created_at, status = 'Reviewing') => createApplicant({
      full_name, created_at, submittedAt: created_at, email: full_name + '@example.test', position: 'QA Engineer', status,
    });
    const last = await make('Zara', '2025-04-01T00:00:00Z');
    const first = await make('Adil', '2025-04-01T23:59:59.999Z');
    await make('Extra', '2025-04-02T00:00:00Z');
    await make('Other', '2025-04-01T12:00:00Z', 'New');
    const list = async query => (await adminGet('applications?' + new URLSearchParams(query))).json();
    for (const search of ['zAR', 'zara@example.test', last.application_reference.toLowerCase()]) {
      const result = await list({ search });
      assert.deepEqual(result.applications.map(item => item.id), [last.id]);
    }
    assert.equal((await list({ search: '%' })).total, 0);
    const params = { position: 'QA Engineer', status: 'Under Review', from: '2025-04-01', to: '2025-04-01',
      limit: 1, sort: 'name', order: 'asc' };
    const page = await list(params);
    assert.deepEqual(page.pagination, { total: 2, page: 1, totalPages: 2, limit: 1 });
    assert.equal(page.applications[0].id, first.id);
    assert.equal((await list({ ...params, page: 2 })).applications[0].id, last.id);
    assert.equal((await list({ ...params, order: 'desc' })).applications[0].id, last.id);
    assert.equal((await list({ ...params, sort: 'date' })).applications[0].id, last.id);
    assert.equal((await adminGet('applications/' + first.id + '/cv')).status, 404);
  });

  it('rejects malformed queries, invalid updates, spoofed actors and missing or invalid records', async () => {
    for (const query of ['page=0', 'limit=101', 'limit=3x', 'sort=invalid', 'order=bad', 'status=invalid',
      'from=2025-02-29', 'from=2025-04-03&to=2025-04-02', 'search=a&search=b']) {
      assert.equal((await adminGet('applications?' + query)).status, 400, query);
    }
    for (const body of [{ status: 'Hired', notes: [] }, { status: 'New', notes: 'x'.repeat(5001) },
      { status: 'New', admin_id: 'someone-else' }, { status: ['Interview'] }]) {
      assert.equal((await patch(body)).status, 400);
    }
    assert.equal((await adminGet('applications/%2Fbad/cv')).status, 400);
    assert.equal((await adminGet('applications/missing')).status, 404);
    assert.equal((await patch({ status: 'Hired' }, 'missing')).status, 404);
  });

  it('rejects missing, closed, draft and expired vacancies without a general record or an orphan CV', async () => {
    const before = fs.readdirSync(tempUploadsDir);
    const total = (await pool.query('SELECT count(*) FROM applications')).rows[0].count;
    for (const fields of [null, { status: 'Closed' }, { status: 'Draft' }, { deadline: '2000-01-01' }]) {
      const jobId = fields ? (await createJob({ title: 'Unavailable', ...fields })).id : 'job-missing';
      assert.equal((await fetch(baseUrl + '/api/jobs/' + jobId)).status, 404);
      const form = buildApplicationFormData({ jobId });
      form.append('resume', createDummyPdfBlob(), 'candidate.pdf');
      const result = await fetch(baseUrl + '/api/applications', { method: 'POST', body: form });
      assert.equal(result.status, 409);
      await assert.rejects(createApplicant({ job_id: jobId }), VacancyUnavailableError);
    }
    assert.equal((await pool.query('SELECT count(*) FROM applications')).rows[0].count, total);
    assert.deepEqual(fs.readdirSync(tempUploadsDir), before);
  });

  async function expectUnready() {
    await assert.rejects(assertDatabaseReady());
    const response = await fetch(baseUrl + '/api/health');
    assert.equal(response.status, 503);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.deepEqual(await response.json(), { status: 'unavailable' });
  }

  it('detects drift before migration and reports unready until the original schema is restored', async () => {
    for (const [table, column] of [['applications', 'country'], ['jobs', 'title'],
      ['application_status_history', 'admin_id'], ['application_status_history', 'changed_at']]) {
      await pool.query(`ALTER TABLE ${table} RENAME COLUMN ${column} TO missing_field`);
      try {
        await expectUnready();
        await assert.rejects(pool.query(schema), /Missing column/);
      } finally {
        await pool.query(`ALTER TABLE ${table} RENAME COLUMN missing_field TO ${column}`);
      }
    }
    await pool.query('ALTER TABLE application_status_history RENAME TO missing_history');
    try {
      await expectUnready();
      await assert.rejects(pool.query(schema), /Incomplete installed schema/);
    } finally {
      await pool.query('ALTER TABLE missing_history RENAME TO application_status_history');
    }
    await pool.query('ALTER INDEX applications_email_idx RENAME TO missing_index');
    try {
      await expectUnready();
    } finally {
      await pool.query('ALTER INDEX missing_index RENAME TO applications_email_idx');
    }
    await assertDatabaseReady();
    assert.equal((await fetch(baseUrl + '/api/health')).status, 200);
  });

  it('guards integer conversions, refuses a blocked rewrite, preserves data and accepts fractional years', async () => {
    const file = async () => (await pool.query("SELECT pg_relation_filenode('applications') AS id")).rows[0].id;
    await pool.query('ALTER TABLE applications ALTER COLUMN experience_years TYPE integer');
    const original = await file();
    await expectUnready();
    await assert.rejects(pool.query(schema), /planned rewrite/);
    const reader = await pool.connect();
    const migration = await pool.connect();
    try {
      await reader.query('BEGIN');
      await reader.query('SELECT id FROM applications LIMIT 1');
      await migration.query("SET jb.allow_experience_rewrite = 'on'");
      await assert.rejects(migration.query(schema), { code: '55P03' });
      await migration.query('ROLLBACK');
      await reader.query('ROLLBACK');
      assert.equal(await file(), original);
      await migration.query(schema);
    } finally {
      await reader.query('ROLLBACK');
      reader.release();
      migration.release(true);
    }
    const converted = await file();
    assert.notEqual(converted, original);
    await pool.query(schema);
    assert.equal(await file(), converted);
    await assertDatabaseReady();
    const existing = await (await adminGet('applications/' + createdApplicationId)).json();
    assert.equal(existing.application.experience_years, 6);
    assert.equal(existing.application.timeline.length, 9);
    const form = buildApplicationFormData({ experienceYears: '1.5', experience: 'Analyst (1-2 years)' });
    form.append('resume', createDummyPdfBlob(), 'analyst.pdf');
    const response = await fetch(baseUrl + '/api/applications', { method: 'POST', body: form });
    assert.equal(response.status, 201);
    const { application } = await response.json();
    const details = await (await adminGet('applications/' + application.id)).json();
    assert.equal(details.application.experience_years, 1.5);
    assert.equal(details.application.job_id, null);
  });

  it('supports .env dynamic loading (CRLF, quotes, case-insensitive email) and returns 503 if unconfigured', async () => {
    const savedEmail = process.env.ADMIN_EMAIL;
    const savedPasswordHash = process.env.ADMIN_PASSWORD_HASH;
    const savedSecret = process.env.TOKEN_SECRET;
    const savedEnvFiles = process.env.JB_ENV_FILES;

    const testEnvFile = path.join(tempRoot, 'isolated.env');
    try {
      delete process.env.ADMIN_EMAIL;
      delete process.env.ADMIN_PASSWORD_HASH;
      delete process.env.TOKEN_SECRET;
      process.env.JB_ENV_FILES = testEnvFile;
      const fixtureEmail = randomBytes(8).toString('hex') + '@example.test';
      const fixturePassword = randomBytes(16).toString('hex') + '#!';

      // Missing .env -> 503 configuration error (not misleading 401)
      const unconfiguredRes = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fixtureEmail, password: fixturePassword }),
      });
      assert.equal(unconfiguredRes.status, 503);

      // Write quoted CRLF .env dynamically without server restart
      fs.writeFileSync(
        testEnvFile,
        `ADMIN_EMAIL="${fixtureEmail.toUpperCase()}"\r\nADMIN_PASSWORD_HASH="${bcrypt.hashSync(fixturePassword, 12)}"\r\nTOKEN_SECRET='${randomBytes(32).toString('hex')}'\r\n`,
        'utf8',
      );

      const envLoginRes = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fixtureEmail, password: fixturePassword }),
      });
      assert.equal(envLoginRes.status, 200);
      const envLoginJson = await envLoginRes.json();
      assert.equal(envLoginJson.token, undefined);

      const envMeRes = await fetch(`${baseUrl}/api/admin/me`, {
        headers: { Cookie: envLoginRes.headers.get('set-cookie').split(';')[0] },
      });
      assert.equal(envMeRes.status, 200);

      // Wrong password against loaded .env returns 401
      const wrongRes = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fixtureEmail, password: fixturePassword + '!' }),
      });
      assert.equal(wrongRes.status, 401);
    } finally {
      if (savedEmail !== undefined) process.env.ADMIN_EMAIL = savedEmail;
      else delete process.env.ADMIN_EMAIL;
      if (savedPasswordHash !== undefined) process.env.ADMIN_PASSWORD_HASH = savedPasswordHash;
      else delete process.env.ADMIN_PASSWORD_HASH;
      if (savedSecret !== undefined) process.env.TOKEN_SECRET = savedSecret;
      else delete process.env.TOKEN_SECRET;
      if (savedEnvFiles !== undefined) process.env.JB_ENV_FILES = savedEnvFiles;
      else delete process.env.JB_ENV_FILES;
      if (fs.existsSync(testEnvFile)) fs.unlinkSync(testEnvFile);
    }
  });
});
