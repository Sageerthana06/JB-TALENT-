// Run from frontend. Build in a disposable folder and mock the database before importing the app.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { mock } from 'node:test';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { build } from 'vite';

const requireBackend = createRequire(new URL('../../backend/package.json', import.meta.url));
const bcrypt = requireBackend('bcryptjs');
const { Pool } = requireBackend('pg');
mock.method(Pool.prototype, 'connect', () => assert.fail('Unexpected database connection'));
mock.method(Pool.prototype, 'query', async (sql) => {
  assert.match(sql, /^SELECT (?:\* FROM jobs|(?:job_id, status|id, application_reference)[\s\S]+FROM applications)/);
  return { rows: [] };
});
const email = 'login-check@example.test';
const password = ' ' + randomBytes(12).toString('hex') + '! ';
const temp = mkdtempSync(path.join(tmpdir(), 'jb-login-test-'));
process.env.JB_ENV_FILES = path.join(temp, '.env');
process.env.DATABASE_URL = '';
process.env.TEST_DATABASE_URL = 'postgres://127.0.0.1/jb_login_test';
process.env.TEST_DATABASE_ALLOWED_HOSTS = '127.0.0.1';
process.env.CV_STORAGE_PROVIDER = 'local';
process.env.CORS_ALLOWED_ORIGINS = '';
process.env.TRUSTED_PROXY_IPS = '';
process.env.JB_UPLOADS_DIR = path.join(temp, 'uploads');
process.env.ADMIN_EMAIL = email;
process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync(password, 10);
process.env.TOKEN_SECRET = randomBytes(32).toString('hex');

const faults = [];
let server, browser;
try {
  const clientDist = path.join(temp, 'dist');
  await build({ envFile: false, build: { outDir: clientDist, emptyOutDir: false } });
  process.env.NODE_ENV = 'test';
  const { createApp } = await import('../../backend/app.js');
  server = createApp({ clientDist }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseURL = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  for (const [width, height] of [[1280, 800], [768, 1024], [360, 800], [390, 844], [430, 932]]) {
    const touch = width < 1024;
    for (const route of ['/admin/login.html', '/portal/admin/login']) {
      const context = await browser.newContext({
        baseURL, viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      await page.route('**/*', (request) =>
        new URL(request.request().url()).origin === baseURL ? request.continue() : request.abort());
      await page.addInitScript(() => {
        window.policyViolations = [];
        document.addEventListener('securitypolicyviolation', (event) =>
          window.policyViolations.push(event.violatedDirective));
      });
      page.setDefaultTimeout(8000);
      const activate = el => touch ? el.tap() : el.click();
      let submissions = 0;
      page.on('request', req => { if (req.method() === 'POST') submissions++; });
      page.on('pageerror', error => faults.push(error.message));
      page.on('console', msg => {
        if (msg.type() !== 'error') return;
        // The deliberate bad password below must produce a real 401.
        if (msg.location().url === baseURL + '/api/admin/login' && msg.text().includes('401')) return;
        faults.push(msg.text());
      });
      await page.goto(route);
      const user = page.locator('#admin-email[name=email][type=email][autocomplete=username]');
      const pass = page.locator('#admin-password[name=password][autocomplete=current-password]');
      const submit = page.locator('form button[type=submit]');
      await activate(user);
      assert.deepEqual(await page.evaluate(() => window.policyViolations), []);
      await page.keyboard.type(email);
      assert.equal(await user.inputValue(), email);
      await page.keyboard.press('Tab');
      assert(await pass.evaluate(input => input === document.activeElement));
      await activate(pass);
      await page.keyboard.type('wrong-password');
      assert.equal(await pass.inputValue(), 'wrong-password');
      await page.keyboard.press('Tab');
      const toggle = page.getByRole('button', { name: 'Show password' });
      assert(await toggle.evaluate(button => button === document.activeElement));
      await activate(toggle);
      assert.equal(await pass.getAttribute('type'), 'text');
      await activate(page.getByRole('button', { name: 'Hide password' }));
      assert.equal(await pass.getAttribute('type'), 'password');
      assert.equal(await pass.inputValue(), 'wrong-password');
      assert.equal(submissions, 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

      if (!touch) {
        await user.selectText();
        await page.keyboard.press('Control+c');
        await user.clear();
        await page.keyboard.press('Control+v');
        assert.equal(await user.inputValue(), email);
        await pass.selectText();
        await page.keyboard.press('Control+v');
        assert.equal(await pass.inputValue(), email);
        await activate(submit);
        await page.getByText('Invalid email or password', { exact: true }).waitFor();
        assert.equal((await context.request.get('/api/admin/me')).status(), 401);
        assert(await user.isEditable() && await pass.isEditable() && await submit.isEnabled());
      }

      // Password managers may populate the DOM without firing a change event.
      await pass.evaluate((field, value) => { field.value = value; }, password);
      if (width === 768) await pass.press('Enter');
      else await activate(submit);
      await page.waitForURL(baseURL + '/portal/admin');
      const jobs = page.locator('a[href="/portal/admin/jobs"]').first();
      await jobs.waitFor({ state: 'attached' });
      // Use the browser's cookie handling for the Secure, HttpOnly session.
      const me = await page.evaluate(async () => {
        const response = await fetch('/api/admin/me');
        return { status: response.status, email: (await response.json()).admin?.email };
      });
      assert.deepEqual(me, { status: 200, email });
      const cookie = (await context.cookies()).find(({ name }) => name === 'jb_admin');
      assert.ok(cookie?.httpOnly && cookie.secure && cookie.sameSite === 'Lax');
      assert.equal(await page.evaluate(() =>
        /eyJ[\w-]+\.[\w-]+\.[\w-]+/.test(JSON.stringify([localStorage, sessionStorage]))), false);
      assert.deepEqual(await page.evaluate(() => window.policyViolations), []);
      await page.reload();
      await jobs.waitFor({ state: 'attached' });
      assert.equal(submissions, touch ? 1 : 2);
      const signedOut = page.waitForResponse(res => res.url() === baseURL + '/api/admin/logout');
      await activate(page.getByRole('button', { name: touch ? 'Logout' : 'Sign Out', exact: true }));
      assert.equal((await signedOut).status(), 200);
      await page.waitForURL(baseURL + '/portal/admin/login');
      assert.equal((await context.request.get('/api/admin/me')).status(), 401);
      assert.deepEqual(await page.evaluate(() => window.policyViolations), []);
      await context.close();
      console.log(route + ' passed at ' + width + 'px');
    }
  }
  assert.deepEqual(faults, []);
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  rmSync(temp, { recursive: true, force: true });
}
