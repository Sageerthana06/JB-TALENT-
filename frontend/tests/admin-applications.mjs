// Run from frontend with TEST_DATABASE_URL pointing to a dedicated PostgreSQL test database.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { build, createServer } from 'vite';
import { prepareApplicationDatabase } from '../../backend/tests/applicationDatabase.js';
import { generateApplicantResumePdf } from '../../backend/utils/pdfGenerator.js';

const bcrypt = createRequire(new URL('../../backend/package.json', import.meta.url))('bcryptjs');
const temp = mkdtempSync(path.join(tmpdir(), 'jb-admin-browser-'));
const clientDist = path.join(temp, 'dist');
const uploads = path.join(temp, 'uploads');
const password = randomBytes(24).toString('hex');
const email = 'dashboard@example.test';
const bytes = generateApplicantResumePdf({ fullName: 'Maya Fernando' });
const errors = [];
let db, server, browser, vite;
try {
  await build({ envFile: false, build: { outDir: clientDist, emptyOutDir: false } });
  Object.assign(process.env, {
    NODE_ENV: 'test', JB_ENV_FILES: path.join(temp, 'no-env'), JB_UPLOADS_DIR: uploads,
    CV_STORAGE_PROVIDER: 'local', CORS_ALLOWED_ORIGINS: '', TRUSTED_PROXY_IPS: '',
    ADMIN_EMAIL: email, ADMIN_PASSWORD_HASH: bcrypt.hashSync(password, 4),
    TOKEN_SECRET: randomBytes(32).toString('hex'),
  });
  db = await prepareApplicationDatabase();
  const { createApp } = await import('../../backend/app.js');
  const { createApplicant, createJob, APPLICATION_STATUSES } = await import('../../backend/store/dataStore.js');
  mkdirSync(uploads);
  writeFileSync(path.join(uploads, 'cv-fixture.pdf'), bytes);
  const engineer = await createJob({ title: 'Quality Engineer', company: 'Example', location: 'Colombo',
    category: 'Technology', description: 'Test quality engineering role.' });
  const designer = await createJob({ title: 'Product Designer', company: 'Studio', location: 'Kandy',
    category: 'Design', description: 'Test design role.' });
  const duplicate = await createJob({ title: engineer.title, company: 'Another', location: 'Kandy',
    category: 'Technology', description: 'Another role with the same title.' });
  const names = ['Maya Fernando', 'Zoe Wilson', 'Priya Silva', 'Alex Patel', 'Amal Jay', 'Noah Silva',
    'Ana Martinez', 'Kai Taylor', 'Aditya Rao', 'Janet Chen', 'Fiona Davis', 'Zain Khan'];
  const records = [];
  for (const [index, full_name] of names.entries()) {
    const created_at = new Date(Date.UTC(2026, 10 - Math.floor(index / 2), 20 - index)).toISOString();
    records.push(await createApplicant({
      full_name, created_at, submittedAt: created_at, position: index % 2 ? 'Product Designer' : 'Quality Engineer',
      email: 'person' + index + '@example.test', phone: '+94 77 000 0000', city: 'Colombo', country: 'Sri Lanka',
      status: APPLICATION_STATUSES[index % 6], experience_years: index, education: 'BSc in Computing',
      current_job_title: 'Quality Analyst', experience: 'Software testing', skills: ['SQL', 'React'],
      current_salary: 'LKR 100,000', expected_salary: 'LKR 120,000', cover_letter: 'My application for this opportunity.',
      linkedin_url: index ? 'https://linkedin.com.invalid/' : 'https://www.linkedin.com/in/example',
      cv_path: 'cv-fixture.pdf', cv_filename: 'profile.pdf', cv_size: bytes.length, privacy_consent: true,
    }));
  }
  server = createApp({ clientDist }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseURL = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', err => errors.push(err.message));
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener('securitypolicyviolation', e => window.violations.push(e.violatedDirective));
  });
  await page.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  async function layout(name) {
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
    assert.deepEqual(await page.evaluate(() => window.violations), []);
    if (process.env.JB_TEST_SHOTS) await page.screenshot({ path: path.join(process.env.JB_TEST_SHOTS, name + '.png') });
  }
  const button = name => page.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog');
  const table = page.locator('tbody');
  const waitRows = n => page.waitForFunction(count => document.querySelectorAll('tbody tr').length === count, n);

  await page.goto('/');
  await page.locator('.job [data-apply="' + engineer.id + '"]').waitFor();
  assert.equal((await context.request.get('/uploads/cv-fixture.pdf')).status(), 404);
  assert.equal((await context.request.get('/api/admin/applications/' + records[0].id + '/cv')).status(), 401);
  await page.goto('/portal/admin');
  await page.waitForURL('**/portal/admin/login');
  await page.locator('#admin-email').fill(email);
  await page.locator('#admin-password').fill(password);
  await page.locator('button[type=submit]').click();
  const counts = page.getByRole('region', { name: 'Application counts' });
  await counts.waitFor();
  assert.equal(await counts.locator('a').count(), 7);
  assert.deepEqual(await counts.locator('a').evaluateAll(links => links.map(link => link.querySelector('p').textContent)),
    ['12', '2', '2', '2', '2', '2', '2']);
  await layout('overview');
  await table.getByText('View', { exact: true }).first().click();
  await dialog.getByRole('heading', { name: names[0] }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('id'), records[0].id);
  for (const field of ['BSc in Computing', 'Software testing', 'LKR 100,000', 'LKR 120,000',
    'My application for this opportunity.', 'Application submitted']) {
    await dialog.getByText(field, { exact: true }).waitFor();
  }
  assert.equal(await dialog.getByRole('link').getAttribute('href'), 'https://www.linkedin.com/in/example');
  await layout('details');
  const downloadPromise = page.waitForEvent('download');
  await button('Download CV').click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'profile.pdf');
  assert.deepEqual(readFileSync(await download.path()), bytes);
  await dialog.getByLabel('Application status').selectOption({ label: 'Under Review' });
  await dialog.getByLabel('Internal consultant notes').fill('Follow up on Friday.');
  await button('Save changes').click();
  await dialog.getByText('New → Under Review', { exact: true }).waitFor();
  await page.reload();
  await dialog.getByText('New → Under Review', { exact: true }).waitFor();
  assert.equal(await dialog.getByLabel('Internal consultant notes').inputValue(), 'Follow up on Friday.');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await waitRows(10);
  await layout('applications');
  await page.getByLabel('Rows per page').selectOption('5');
  await waitRows(5);
  await button('Next').click();
  await button(names[5]).waitFor();
  await page.getByLabel('Sort by').selectOption('name-asc');
  await button('Aditya Rao').waitFor();
  assert.ok((await table.locator('tr').first().innerText()).includes('Aditya Rao'));
  const search = page.getByRole('searchbox');
  for (const term of ['Maya', 'person1@example.test', records[0].application_reference]) {
    await search.fill(term);
    await button(term.includes('@') ? names[1] : names[0]).waitFor();
    await waitRows(1);
    assert.equal(page.url().includes(term), false);
  }
  await button('Reset').click();
  await waitRows(10);
  await button('Under Review').click();
  await waitRows(3);
  await page.getByLabel('Filter by position').selectOption('Quality Engineer');
  await waitRows(1);
  await button('All').click();
  await waitRows(6);
  await page.getByLabel('From (UTC)').fill('2026-11-20');
  await waitRows(1);
  await page.getByLabel('Through (UTC)').fill('2026-11-19');
  await page.getByRole('alert').waitFor();
  await page.getByLabel('Through (UTC)').fill('2026-11-20');
  await waitRows(1);
  await page.getByLabel('Change status for Maya Fernando').selectOption({ label: 'Interview' });
  await page.getByText(/Saved Interview for/).waitFor();
  await page.getByRole('link', { name: 'Dashboard Overview' }).click();
  await counts.getByRole('link', { name: /3 Interview Scheduled/ }).click();
  await waitRows(3);
  await page.setViewportSize({ width: 360, height: 800 });
  await layout('mobile-applications');
  await button(names[0]).click();
  await dialog.getByText('Under Review → Interview', { exact: true }).waitFor();
  await layout('mobile-details');
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.ok(await button('Save changes').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await button('Close applicant details').click();
  await page.setViewportSize({ width: 1440, height: 980 });
  await verifyVacancyApplications();
  await page.goto('/portal/admin/applicants?status=Interviewed');
  await waitRows(3);
  await context.clearCookies();
  await button('All').click();
  await page.waitForURL('**/portal/admin/login');
  assert.equal(await page.getByText(names[0]).count(), 0);
  assert.deepEqual(errors, []);
  console.log('Dashboard, application management, real PostgreSQL, CV bytes, mobile layout and session expiry passed.');

  async function verifyVacancyApplications() {
    const field = key => page.locator('#apply-form [name="' + key + '"]');
    const position = field('position');
    const next = () => page.locator('.step-actions .primary').click();
    const checkPosition = async (job, title = job.title) => {
      assert.equal(await position.inputValue(), title);
      assert.equal(await position.getAttribute('data-job-id') || '', job?.id || '');
    };
    async function apply(job) {
      await page.locator('[data-apply="' + job.id + '"]').click();
      await page.waitForURL('**/#apply');
      await checkPosition(job);
    }
    // Use Chromium's same-origin cookie handling for the Secure admin session.
    const readAdmin = path => page.evaluate(async endpoint => {
      const response = await fetch('/api/admin/' + endpoint);
      if (response.status !== 200) throw new Error('Admin read returned ' + response.status);
      if (endpoint.endsWith('/cv')) return Array.from(new Uint8Array(await response.arrayBuffer()));
      return response.json();
    }, path);
    async function submit(job, title = job.title) {
      await checkPosition(job, title);
      await field('fullName').fill('Vacancy Candidate');
      await field('email').fill('vacancy@example.test');
      await field('phone').fill('+94 77 123 4567');
      await field('location').fill('Colombo, Sri Lanka');
      await next();
      await checkPosition(job, title);
      await field('qualification').selectOption('Diploma');
      await field('fieldOfStudy').fill('Engineering');
      await next();
      await checkPosition(job, title);
      await field('jobTitle').fill('Analyst');
      await field('experienceYears').selectOption('1-2');
      await next();
      await checkPosition(job, title);
      await page.locator('#jb-skills-input').fill('Testing');
      await page.locator('#jb-skills-input').press('Enter');
      await next();
      await checkPosition(job, title);
      await page.locator('.review-card').getByText(title, { exact: true }).waitFor();
      await field('cv').setInputFiles({ name: 'candidate.pdf', mimeType: 'application/pdf', buffer: bytes });
      await field('consent').check();
      const submitted = page.waitForResponse(baseURL + '/api/applications');
      await next();
      const response = await submitted;
      assert.equal(response.status(), 201);
      const request = response.request();
      const payload = await new Response(request.postDataBuffer(), {
        headers: { 'Content-Type': request.headers()['content-type'] },
      }).formData();
      assert.equal(payload.get('jobId'), job?.id ?? 'general');
      const { application } = await response.json();
      await page.locator('.receipt strong').filter({ hasText: application.application_reference }).waitFor();
      const { rows } = await db.pool.query(
        'SELECT id, job_id, position, experience_years FROM applications WHERE application_reference = $1',
        [application.application_reference],
      );
      assert.deepEqual(rows, [{ id: application.id, job_id: job?.id ?? null, position: title, experience_years: 1.5 }]);
      const details = (await readAdmin('applications/' + application.id)).application;
      assert.equal(details.job_id, rows[0].job_id);
      assert.equal(details.status, 'New');
      assert.equal(details.timeline[0].type, 'submitted');
      const cv = await readAdmin('applications/' + application.id + '/cv');
      assert.deepEqual(Buffer.from(cv), bytes);
      return application.id;
    }

    await page.goto('/');
    await apply(engineer);
    await apply(designer);
    await page.reload();
    const first = await submit(designer);
    // A new application after a receipt must get a fresh wizard.
    await apply(duplicate);
    await submit(duplicate);
    await page.goto('/');
    await apply(designer);
    await page.goto('/portal/jobs');
    await page.locator('a[href="/portal/apply/' + engineer.id + '"]').click();
    await submit(engineer); // explicit deep link wins over the previous draft
    await page.goto('/portal/apply');
    await position.fill('Quality');
    await page.getByRole('option', { name: new RegExp(duplicate.id) }).click();
    await checkPosition(duplicate);
    await position.fill(designer.title);
    await submit(null, designer.title); // typed title alone must not attach an ID
    await page.goto('/portal/apply/general');
    await submit(null, 'General Talent Pool (Any Suitable Role)');

    const { jobs } = await readAdmin('jobs');
    const { kpis, analytics } = await readAdmin('dashboard');
    assert.equal(kpis.totalApplications, records.length + 5);
    for (const job of [designer, engineer, duplicate]) {
      const list = await readAdmin('applications?jobId=' + job.id);
      assert.equal(list.pagination.total, 1);
      assert.equal(list.applications[0].job_id, job.id);
      assert.equal(jobs.find(item => item.id === job.id).applicantCount, 1);
      assert.equal(analytics.jobPerformance.find(item => item.id === job.id).totalApplicants, 1);
    }
    assert.equal(analytics.categoryBreakdown.find(item => item.category === 'Technology').applicantCount, 2);
    await page.goto('/portal/admin/applicants?id=' + first);
    await dialog.getByText('Vacancy ID · ' + designer.id).waitFor();
    await dialog.getByText(designer.title, { exact: true }).waitFor();
    await button('Close applicant details').click();
    assert.deepEqual(errors, []);
    console.log('Vacancy cards, both forms, 3 linked and 2 general submissions, PostgreSQL, admin details, CV and counts passed.');
  }

  // Exercise direct navigation and same-origin login through the development proxy, too.
  process.env.NODE_ENV = 'development';
  vite = await createServer({
    envFile: false,
    server: { host: '127.0.0.1', port: 5191, proxy: { '/api': { target: baseURL } } },
  });
  await vite.listen();
  const dev = await browser.newPage({ baseURL: vite.resolvedUrls.local[0] });
  dev.on('pageerror', err => errors.push(err.message));
  await dev.goto('/');
  await dev.locator('.job [data-apply="' + engineer.id + '"]').waitFor();
  await dev.goto('/portal/admin/applicants?status=Interviewed');
  await dev.waitForURL('**/portal/admin/login');
  await dev.locator('#admin-email').fill(email);
  await dev.locator('#admin-password').fill(password);
  await dev.locator('button[type=submit]').click();
  await dev.waitForURL('**/portal/admin/applicants?status=Interviewed');
  await dev.getByRole('button', { name: names[0], exact: true }).waitFor();
  assert.equal(await dev.locator('tbody tr').count(), 3);
  await dev.getByRole('button', { name: 'Sign Out' }).click();
  await dev.waitForURL('**/portal/admin/login');
  assert.deepEqual(errors, []);
  console.log('Vite public homepage, protected deep link, proxy login and sign-out passed.');
} finally {
  await browser?.close();
  await vite?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  await db?.cleanup();
  rmSync(temp, { recursive: true, force: true });
}
