import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const port = 3113;
const base = `http://127.0.0.1:${port}`;
async function selectLanguage(page, lang) {
  const trigger = page.locator('.dz-language-trigger');
  await trigger.click();
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
  await page.getByRole('button', { name: lang === 'fa' ? 'فارسی' : 'English', exact: true }).click();
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
}
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* starting */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'Run npm run build before the browser test.');
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));

  await page.goto(base + '/');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  await selectLanguage(page, 'fa');
  assert.equal(await page.locator('html').getAttribute('lang'), 'fa');
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.getByRole('heading', { name: 'یک فروشگاه برای تمام دنیای گیمینگ.' }).waitFor();

  await page.goto(base + '/shop');
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await page.locator('.product-card').count(), 29);
  await page.getByRole('heading', { name: 'فروشگاه گیمینگ' }).waitFor();
  await page.getByLabel('جستجوی محصولات').fill('هدست');
  await page.getByRole('button', { name: 'جستجو', exact: true }).click();
  await page.waitForURL('**/shop?search=*');
  assert.ok(await page.locator('.product-card').count() > 0);

  await page.goto(base + '/shop');
  await page.locator('.catalog-product').first().getByRole('button', { name: /افزودن/ }).click();
  await page.getByRole('link', { name: 'سبد خرید' }).click();
  assert.ok(await page.locator('.cart-line').count() > 0);
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.ok(await page.locator('.cart-line').count() > 0);

  await selectLanguage(page, 'en');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.goto(base + '/shop');
  await page.getByRole('heading', { name: 'The gaming store' }).waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  for (const lang of ['fa', 'en']) {
    if (lang === 'fa') await selectLanguage(page, 'fa');
    for (const path of ['/', '/shop', '/cart', '/support', '/how-it-works']) {
      await page.goto(base + path);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true,
        `Horizontal overflow at ${lang} ${path}`);
      await page.locator('.dz-header-login-button svg').waitFor({ state: 'visible' });
    }
  }

  await page.goto(base + '/login');
  assert.equal(await page.getByRole('group', { name: 'Language / زبان' }).count(), 1);
  // Password visibility must not reset typed or browser-populated values.
  for (const route of ['/login', '/signup']) {
    await page.goto(base + route);
    const field = page.locator('#password');
    const toggle = page.locator('.auth-password-toggle');
    const sample = 'Test-only-password-123!';
    await field.fill(sample);
    for (const type of ['text', 'password', 'text', 'password']) {
      await toggle.click();
      assert.equal(await field.getAttribute('type'), type);
      assert.equal(await field.inputValue(), sample);
    }
    // Simulate a password manager setting the DOM value without an input event.
    await field.evaluate(el => { el.value = 'Autofill-test-only-456!'; });
    await toggle.click();
    assert.equal(await field.inputValue(), 'Autofill-test-only-456!');
    await toggle.click();
    assert.equal(await field.inputValue(), 'Autofill-test-only-456!');
  }
  assert.deepEqual(runtimeErrors, []);
  console.log('PASS: fa/en switch, RTL, translated catalog search, cookie persistence, cart, mobile and auth switch');
} finally {
  await browser?.close();
  server.kill();
}
