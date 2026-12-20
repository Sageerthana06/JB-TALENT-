import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

// Run against an isolated Vite server. No database or real applications are needed.
process.env.VITE_USE_SAMPLE_DATA = 'true';
const server = await createServer({ mode: 'portal', server: { host: '127.0.0.1', port: 5193 } });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const faults = [];

async function checkLayout(page, route, width) {
  await page.goto(route);
  await page.locator('h1').waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const result = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector)?.getBoundingClientRect();
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflows');
    for (const el of document.querySelectorAll('header, main, footer, main *:not(svg *)')) {
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) {
        issues.push(el.tagName + '.' + el.className + ' exceeds its container');
      }
    }
    if (box('.home-hero')) {
      if (box('.skip-nav').bottom > 0) issues.push('skip link visible before focus');
      if (box('header').bottom > box('.eyebrow').top) issues.push('header covers introduction');
      if (box('h1').bottom > box('.home-description').top) issues.push('title covers subtitle');
      if (box('.home-description').bottom > Math.min(box('form').top, box('.home-actions').top)) {
        issues.push('subtitle covered by controls');
      }
      if (box('.home-hero').height < innerHeight - 1) issues.push('hero too short');
      if (innerWidth >= 1024 && innerHeight >= 768 && box('.highlight-list').bottom > innerHeight + 1) {
        issues.push('desktop highlights below fold');
      }
      const columns = (selector) => getComputedStyle(document.querySelector(selector)).gridTemplateColumns.split(' ').length;
      if (columns('.highlight-list') !== (innerWidth < 768 ? 2 : 4)) issues.push('feature columns');
      if (innerWidth < 768) {
        if (columns('.vacancy-search') !== 1 || columns('.home-actions') !== 1) issues.push('stacking');
        if (box('.home-description').bottom > box('.building-scene').top) issues.push('image overlaps copy');
        const chat = box('.floating-whatsapp');
        const form = box('form');
        if (chat.left < form.right && chat.right > form.left && chat.bottom > form.top && chat.top < form.bottom) {
          issues.push('WhatsApp covers search');
        }
      }
    }
    return issues;
  });
  assert.deepEqual(result, [], width + 'px ' + route + ' ' + result.join(', '));
}

async function checkMenu(page, mobile) {
  const toggle = page.getByRole('button', { name: 'Open menu' });
  if (mobile) {
    await toggle.click();
    const heights = await page.locator('#home-links a').evaluateAll((links) => links.map((a) => a.offsetHeight));
    assert(heights.every((height) => height >= 44));
    await page.keyboard.press('Escape');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    await toggle.click();
  }
  const language = page.getByRole('combobox', { name: 'Language' });
  await language.selectOption('ta');
  assert.equal(await language.inputValue(), 'ta');
  await language.selectOption('si');
  await page.getByRole('link', { name: 'Categories', exact: true }).click();
  await page.waitForSelector('#home-links [href="/#categories"][aria-current]', { state: 'attached' });
  const categoryBox = await page.locator('#categories').boundingBox();
  assert(categoryBox.y >= (await page.locator('header').boundingBox()).height - 1);
  await page.locator('.category-grid a').filter({ hasText: 'Hospitality' }).click();
  await page.locator('.vacancy-card').waitFor();
  assert.equal(await page.locator('.vacancy-card h3').innerText(), 'Hotel Manager');
  if (mobile) await toggle.click();
  assert.equal(await language.inputValue(), 'si');
  await page.getByRole('link', { name: 'Apply Now', exact: true }).click();
  await page.locator('.sample-form').waitFor();
  assert.equal(await page.locator('[name=jobId]').inputValue(), '');
}

async function checkSearchAndApply(page) {
  await page.goto('/');
  await page.locator('.category-grid').waitFor();
  assert.equal(await page.locator('.category-grid a').count(), 8);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'skip-nav');
  assert((await page.locator('.skip-nav').boundingBox()).y >= 0);
  await page.keyboard.press('Enter');
  await page.waitForSelector('#content:focus');
  await page.fill('[name=q]', '  REACT  ');
  await page.fill('[name=location]', 'colom');
  await page.selectOption('[name=category]', 'IT');
  await page.locator('form button').click();
  await page.locator('.vacancy-card').waitFor();
  assert.equal(await page.locator('.vacancy-card h3').innerText(), 'Software Engineer');
  await page.fill('[name=location]', 'Dubai');
  await page.locator('form button').click();
  await page.getByText('No matching vacancies found.').waitFor();
  await page.getByRole('button', { name: 'Reset Filters' }).click();
  await page.getByText('8 vacancies').waitFor();
  assert.equal(await page.locator('.vacancy-card').count(), 8);
  await page.getByRole('link', { name: 'Apply for Software Engineer' }).click();
  assert.equal(await page.locator('[name=jobId]').inputValue(), 'software-engineer');
  const submit = page.getByRole('button', { name: 'Submit Application' });
  await submit.click();
  assert.equal(await page.locator('[role=alert]').count(), 4);
  await page.fill('[name=fullName]', 'Sample Candidate');
  await page.fill('[name=email]', 'invalid');
  await page.fill('[name=phone]', '123-abc');
  const file = page.locator('[name=resume]');
  await file.setInputFiles({ name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from('sample') });
  await submit.click();
  assert.equal(await page.locator('[role=alert]').count(), 3);
  await page.fill('[name=email]', 'sample@example.com');
  await page.fill('[name=phone]', '+94 77 123 4567');
  await file.setInputFiles({ name: 'CV.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await submit.click();
  await page.getByRole('status').filter({ hasText: 'submitted successfully' }).waitFor();
}

try {
  await server.listen();
  const page = await browser.newPage({ baseURL: server.resolvedUrls.local[0], reducedMotion: 'reduce' });
  page.setDefaultTimeout(7000);
  page.on('pageerror', (error) => faults.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') faults.push(message.text()); });
  page.on('request', (req) => { if (req.method() === 'POST') faults.push('Unexpected POST to ' + req.url()); });
  for (const [width, height] of [[320, 640], [360, 800], [480, 854], [768, 1024], [1024, 768], [1280, 800], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    for (const route of ['/', '/jobs', '/jobs/customer-service-agent', '/apply', '/admin/login']) {
      await checkLayout(page, route, width);
    }
    console.log('Layout checks passed at ' + width + 'px');
  }
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await checkMenu(page, width < 1024);
    await checkSearchAndApply(page);
    console.log('Navigation, search, validation and application passed at ' + width + 'px');
  }
  assert.deepEqual(faults, []);
} finally {
  await browser.close();
  await server.close();
}
