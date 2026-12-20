import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// Check the actual static files with no dev server and no API.
const home = new URL('../public/index.html', import.meta.url).href;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const errors = [];

async function checkLayout(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto(home);
  await page.locator('.job').first().waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const issues = await page.evaluate(() => {
    const failures = [];
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    const columns = (selector) => getComputedStyle(document.querySelector(selector)).gridTemplateColumns.split(' ').length;
    if (document.documentElement.scrollWidth > innerWidth) failures.push('horizontal scrolling');
    if (rect('.skip-link').bottom > 0) failures.push('skip link visible');
    if (rect('.masthead').bottom > rect('.tagline').top) failures.push('header covers tagline');
    if (rect('#headline').bottom > rect('.subtitle').top) failures.push('title covers subtitle');
    if (rect('.subtitle').bottom > rect('.search-form').top) failures.push('form covers subtitle');
    if (rect('.search-form').bottom > rect('.actions').top) failures.push('button overlap');
    if (rect('.hero').height < innerHeight - 1) failures.push('short hero');
    if (columns('.features') !== (innerWidth < 1024 ? 2 : 4)) failures.push('feature layout');
    if (columns('.purpose') !== (innerWidth < 1024 ? 1 : 2)) failures.push('purpose layout');
    if (innerWidth < 768 && (columns('.search-form') !== 1 || columns('.actions') !== 1)) failures.push('stacking');
    if (innerWidth < 768 && rect('.subtitle').bottom > rect('.scene').top) failures.push('photo covers subtitle');
    for (const el of document.querySelectorAll('header *, main *')) {
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) failures.push(el.tagName + '.' + el.className);
    }
    for (const img of document.images) if (!img.naturalWidth) failures.push('missing ' + img.src);
    const ctx = document.createElement('canvas').getContext('2d');
    for (const input of document.querySelectorAll('.search-form input')) {
      const style = getComputedStyle(input);
      ctx.font = style.font;
      ctx.letterSpacing = style.letterSpacing;
      if (ctx.measureText(input.placeholder).width > input.clientWidth + 1) failures.push('clipped ' + input.name);
    }
    const sector = document.querySelector('.search-form select');
    const style = getComputedStyle(sector);
    ctx.font = style.font;
    ctx.letterSpacing = style.letterSpacing;
    const available = sector.clientWidth - parseFloat(style.paddingRight);
    for (const option of sector.options) {
      if (ctx.measureText(option.text).width > available + 1) failures.push('clipped ' + option.text);
    }
    return failures;
  });
  assert.deepEqual(issues, [], width + 'px ' + issues.join(', '));
  console.log('Standalone layout passed at ' + width + 'px');
}

async function interact(page, width) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(home);
  assert.equal(await page.locator('.job').count(), 8);
  assert.equal(await page.locator('#sectors button').count(), 8);
  await page.keyboard.press('Tab');
  assert((await page.locator('.skip-link').boundingBox()).y >= 0);
  await page.keyboard.press('Enter');
  await page.locator('#content:focus').waitFor();
  for (const lang of ['ta', 'si', 'en']) {
    await page.selectOption('#language', lang);
    assert.equal(await page.inputValue('#language'), lang);
  }
  async function openNav() {
    if (width < 1024) {
      await page.locator('.toggle').click();
      const heights = await page.locator('.links > *').evaluateAll((items) => items.map((el) => el.offsetHeight));
      assert(heights.every((height) => height >= 48));
    }
  }
  await openNav();
  await page.locator('.links [data-apply]').click();
  await page.waitForSelector('#application[open]');
  assert.equal(await page.locator('#menu-panel[open]').count(), 0);
  await page.locator('#apply-form button').click();
  assert.equal(await page.locator('.error:visible').count(), 5);
  await page.keyboard.press('Escape');
  for (const section of ['categories', 'why', 'process', 'home']) {
    await openNav();
    await page.locator('.links [href="#' + section + '"]').click();
    await page.waitForSelector('.links [href="#' + section + '"][aria-current]', { state: 'attached' });
    if (section !== 'home') {
      const area = await page.locator('#' + section).boundingBox();
      assert(area.y >= (await page.locator('.navigation').boundingBox()).height - 2);
    }
  }
  await page.locator('.search-form button').click();
  assert.equal(await page.getByText('No vacancies available right now').count(), 0 + 1);
  await page.fill('[name=fullName]', 'Sample Candidate');
  await page.fill('[name=email]', 'invalid');
  await page.fill('[name=phone]', 'abc');
  await page.setInputFiles('[name=cv]', { name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from('demo') });
  await page.locator('#apply-form button').click();
  assert.equal(await page.locator('.error:visible').count(), 3);
  await page.fill('[name=email]', 'sample@example.org');
  await page.fill('[name=phone]', '+94 77 123 4567');
  await page.setInputFiles('[name=cv]', { name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await page.locator('#apply-form button').click();
  assert(await page.locator('.success').isVisible());
  await page.locator('.success button').click();
  await page.locator('.actions button').click();
  assert.equal(await page.inputValue('[name=job]'), '');
  assert.equal(await page.inputValue('[name=email]'), '');
  await page.keyboard.press('Escape');
  await openNav();
  await page.locator('.admin').click();
  await page.waitForURL('**/admin/login.html');
  await page.locator('.login-card a').click();
  await page.locator('.search-form').waitFor();
  console.log('Standalone navigation, filtering and application passed at ' + width + 'px');
}

try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('request', (req) => { if (req.method() !== 'GET') errors.push('Unexpected request to ' + req.url()); });
  for (const [w, h] of [[320,640],[360,800],[480,854],[768,1024],[1024,768],[1280,800],[1440,900],[1474,1600],[1920,1080]]) {
    await checkLayout(page, w, h);
  }
  for (const width of [360, 768, 1024, 1440]) await interact(page, width);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
