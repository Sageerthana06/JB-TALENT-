import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const message = 'Hello JB TALENT Team, I am interested in your recruitment services. Please provide more information.';
const destination = 'https://wa.me/447847431970?text=' + encodeURIComponent(message);
const job = {
  id: 'test-job', title: 'Hotel Manager', status: 'Active', category: 'Hospitality',
  type: 'Full-time', location: 'London', company: 'Test', skills: [], postedAt: '2026-01-01',
};
const sizes = [[360, 800], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900]];
const server = await createServer({ mode: 'portal', server: { host: '127.0.0.1', port: 5197 } });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const errors = [];

async function checkPage(page, path, ready) {
  await page.goto(path);
  await page.locator(ready).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  const phone = page.locator('header a[href="tel:+447847431970"]');
  assert.equal((await phone.innerText()).trim(), '+44 7847 431970');
  const button = page.getByRole('link', { name: 'Chat with JB TALENT on WhatsApp' });
  assert.equal(await button.count(), 1);
  assert.equal(await button.getAttribute('href'), destination);
  assert.equal(await button.getAttribute('target'), '_blank');
  assert.equal(await button.getAttribute('rel'), 'noopener noreferrer');
  const { width, height } = page.viewportSize();
  const size = width < 768 ? 42 : width < 1024 ? 44 : 48;
  for (const progress of [0, 0.5, 1]) {
    await page.evaluate(async fraction => {
      window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * fraction);
      await new Promise(requestAnimationFrame);
    }, progress);
    assert.deepEqual(await button.boundingBox(), {
      width: size, height: size, x: width - size - (width < 768 ? 16 : 24),
      y: height - size - (width < 768 ? 20 : 24),
    }, path + ' at ' + width);
    const issues = await button.evaluate(el => {
      const box = el.getBoundingClientRect();
      const faults = [];
      if (getComputedStyle(el).backgroundColor !== 'rgb(37, 211, 102)') faults.push('color');
      if (getComputedStyle(el).position !== 'fixed') faults.push('position');
      if (document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) !== el) faults.push('covered');
      if (document.documentElement.scrollWidth > innerWidth) faults.push('horizontal overflow');
      for (const control of document.querySelectorAll('main :is(a, button, input, select, textarea, form), footer a')) {
        const r = control.getBoundingClientRect();
        if (r.width && r.height && r.right > box.left && r.left < box.right && r.top < box.bottom && r.bottom > box.top) {
          faults.push(control.tagName + '.' + control.className);
        }
      }
      return faults;
    });
    assert.deepEqual(issues, [], path + ' at ' + width + ' scroll ' + progress);
  }
}

try {
  await server.listen();
  for (const [width, height] of sizes) {
    const touch = width < 1024;
    const context = await browser.newContext({
      baseURL: server.resolvedUrls.local[0], viewport: { width, height },
      hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
    });
    // Use the real page assets, with no live API writes or external navigation.
    await context.route('**/standalone.html', route => route.fulfill({
      path: fileURLToPath(new URL('../public/index.html', import.meta.url)),
    }));
    await context.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      if (route.request().method() !== 'GET') errors.push('Unexpected request to ' + path);
      const json = path === '/api/admin/session' ? { admin: null } :
        path === '/api/jobs' ? { jobs: [job], total: 1 } : { job, relatedJobs: [] };
      return route.fulfill({ json });
    });
    await context.route('https://wa.me/**', route => route.fulfill({ contentType: 'text/html', body: '' }));
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await checkPage(page, '/standalone.html', '#apply-form');
    await checkPage(page, '/', '#apply-form');
    const chat = page.locator('.floating-whatsapp');
    if (touch) {
      await page.locator('.masthead .toggle').tap();
      await page.locator('#menu-panel[open]').waitFor();
      assert.equal(await chat.isVisible(), false);
      await page.keyboard.press('Escape');
      await chat.waitFor();
    }
    const popup = page.waitForEvent('popup');
    if (touch) await chat.tap();
    else { await chat.focus(); await page.keyboard.press('Enter'); }
    const tab = await popup;
    assert.equal(tab.url(), destination);
    assert.equal(await tab.evaluate(() => window.opener), null);
    await tab.close();
    await checkPage(page, '/jobs', '.vacancy-card');
    await checkPage(page, '/jobs/test-job', 'aside a[href="/apply/test-job"]');
    await checkPage(page, '/apply', '#apply-form');
    await checkPage(page, '/apply/test-job', '#apply-form');
    await page.goto('/admin/login');
    await page.locator('header').waitFor();
    assert.equal(await chat.count(), 0);
    await context.close();
    console.log('WhatsApp checks passed at ' + width + 'px');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
