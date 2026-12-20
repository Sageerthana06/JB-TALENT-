import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jb-talent-phase2-test-'));
const tempDbPath = path.join(tempRoot, 'test-db.json');
const tempUploadsDir = path.join(tempRoot, 'test-uploads');

process.env.JB_DATA_FILE = tempDbPath;
process.env.JB_UPLOADS_DIR = tempUploadsDir;
// Disposable fixtures only. No administrator login details are stored in this file.
const testPassword = randomBytes(20).toString('hex');
process.env.ADMIN_EMAIL = randomBytes(8).toString('hex') + '@example.test';
process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync(testPassword, 12);
process.env.TOKEN_SECRET = randomBytes(32).toString('hex');

const { createApp } = await import('../app.js');
const { reloadStore } = await import('../store/dataStore.js');

let server;
let baseUrl;
let adminToken;
let createdJobId;
let createdApplicationId;

function createDummyPdfBlob(content = 'Test Candidate CV Content') {
  const bytes = Buffer.from(`%PDF-1.4\n1 0 obj <<>> endobj\n% ${content}\n%%EOF\n`, 'utf8');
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
    reloadStore();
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
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('initializes empty database without seeding dummy jobs and survives restart empty', async () => {
    const raw = JSON.parse(fs.readFileSync(tempDbPath, 'utf8'));
    assert.deepEqual(raw, { jobs: [], applicants: [] });

    // Simulate server restart / store reload
    const reloaded = reloadStore();
    assert.equal(reloaded.jobs.length, 0);
    assert.equal(reloaded.applicants.length, 0);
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
    const noAuth = await fetch(`${baseUrl}/api/admin/applications`);
    assert.equal(noAuth.status, 401);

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
    assert.ok(loginJson.token);
    adminToken = loginJson.token;

    const meRes = await fetch(`${baseUrl}/api/admin/me`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(meRes.status, 200);
    const { admin } = await meRes.json();
    assert.equal(admin.email, process.env.ADMIN_EMAIL);
    assert.equal(admin.role, 'superadmin');
    assert.equal(admin.exp - admin.iat, 8 * 60 * 60);
  });

  it('returns zeroed admin overview analytics when no records exist', async () => {
    const res = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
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
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ title: 'Incomplete Role' }),
    });
    assert.equal(invalidRes.status, 400);

    const createRes = await fetch(`${baseUrl}/api/admin/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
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
    assert.equal(created.resumeStoredName, undefined);

    // Search, position filter, and pagination on GET /api/admin/applications
    const listRes = await fetch(
      `${baseUrl}/api/admin/applications?search=Manchester&status=New&position=${encodeURIComponent('Test Platform Architect')}&page=1&limit=5`,
      { headers: { Authorization: `Bearer ${adminToken}` } },
    );
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.applications.length, 1);
    assert.equal(listJson.pagination.total, 1);
    assert.equal(listJson.applications[0].cv_path, undefined);
    assert.deepEqual(listJson.positions, ['Test Platform Architect']);

    // Detail endpoint GET /api/admin/applications/:id
    const detailRes = await fetch(`${baseUrl}/api/admin/applications/${createdApplicationId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(detailRes.status, 200);
    const detailJson = await detailRes.json();
    assert.equal(detailJson.application.experience_years, 6);
    assert.equal(detailJson.application.languages, 'English, Tamil');
    assert.match(detailJson.application.education_history, /Example University/);
    assert.equal(detailJson.application.proficiencies, 'TypeScript · Advanced');
    assert.equal(detailJson.application.cv_path, undefined);

    // Status update across all 6 statuses + validation error on invalid status
    const badStatusRes = await fetch(
      `${baseUrl}/api/admin/applications/${createdApplicationId}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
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
            Authorization: `Bearer ${adminToken}`,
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
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(cvRes.status, 200);
    assert.match(cvRes.headers.get('content-disposition') || '', /test_candidate_cv\.pdf/i);
    const cvText = await cvRes.text();
    assert.match(cvText, /Unique PDF Resume Payload/);

    // Overview KPIs & CSV export
    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const overviewJson = await overviewRes.json();
    assert.equal(overviewJson.kpis.totalApplications, 1);
    assert.equal(overviewJson.kpis.hired, 1);
    assert.equal(overviewJson.analytics.monthlyTrends.length, 1);

    const exportRes = await fetch(`${baseUrl}/api/admin/applicants/export`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(exportRes.status, 200);
    const csvText = await exportRes.text();
    assert.match(csvText, /Test Candidate One/);

    // Delete job cleanup
    const delJobRes = await fetch(`${baseUrl}/api/admin/jobs/${createdJobId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delJobRes.status, 200);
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
      assert.ok(envLoginJson.token);

      const envMeRes = await fetch(`${baseUrl}/api/admin/me`, {
        headers: { Authorization: `Bearer ${envLoginJson.token}` },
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
