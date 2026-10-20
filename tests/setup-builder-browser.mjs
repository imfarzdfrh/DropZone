import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const port = 3114;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* starting */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'Run npm run build before this script.');
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });

  const page = await browser.newPage({ viewport: { width: 1440, height: 980 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base + '/');
  const navLink = page.getByRole('link', { name: 'Build Setup' });
  assert.equal(await navLink.getAttribute('href'), '/setup-builder');
  // A full document navigation must work even when Nuxt's client router is stale.
  const navigation = page.waitForRequest((request) =>
    request.isNavigationRequest() && new URL(request.url()).pathname === '/setup-builder',
  );
  await navLink.click();
  await navigation;
  await page.waitForURL('**/setup-builder');
  // A direct cold request must SSR successfully (not just produce a client-side URL).
  const ssr = await page.request.get(base + '/setup-builder');
  assert.equal(ssr.status(), 200, 'Setup Builder server-side render must return HTTP 200');
  await page.getByRole('heading', { name: /Build your/i }).waitFor();
  assert.equal(await page.locator('.sb-object').count(), 5);

  await page.getByRole('button', { name: 'Inside the PC' }).click();
  await page.getByRole('button', { name: 'Processor', exact: true }).click();
  await page.getByRole('button', { name: /Intel Core i5-12400F/ }).click();
  await page.getByText(/CPU socket LGA1700 does not match motherboard socket AM5/).waitFor();
  await page.getByRole('button', { name: /AMD Ryzen 5 7600/ }).click();
  assert.equal(await page.locator('.sb-issue-error').count(), 0);
  await page.getByRole('button', { name: 'Memory', exact: true }).click();
  await page.getByRole('button', { name: /32 GB DDR4 3200/ }).click();
  await page.getByText(/Motherboard needs DDR5/).waitFor();

  await page.reload();
  await page.getByText(/Motherboard needs DDR5/).waitFor();
  await page.getByRole('button', { name: 'Share build' }).click();

  await page.getByRole('button', { name: 'Reset' }).click();
  await page.locator('.sb-issue-error').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: /Add 4 catalog items/ }).click();
  await page.getByRole('link', { name: 'View cart' }).click();
  assert.equal(await page.locator('.cart-line').count(), 4);

  await page.goto(base + '/setup-builder');
  await page.getByRole('button', { name: 'فارسی' }).click();
  await page.getByRole('heading', { name: /ستاپ گیمینگ/ }).waitFor();
  assert.equal(
    await page.getByRole('link', { name: 'ستاپ خودتو بساز' }).getAttribute('href'),
    '/setup-builder',
  );
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.getByRole('button', { name: 'داخل کیس' }).click();
  await page.getByRole('button', { name: 'پردازنده', exact: true }).click();
  await page.getByRole('button', { name: /Intel Core i5-12400F/ }).click();
  assert.ok(await page.locator('.sb-issue-error').count() >= 1);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/setup-builder');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true, 'RTL horizontal overflow on mobile setup builder');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true, 'LTR horizontal overflow on mobile setup builder');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.locator('.sb-monitor').evaluate((el) => getComputedStyle(el).animationName),
    'none');
  assert.deepEqual(errors, []);
  console.log('PASS: nav, scene, incompatibilities, persistent build, reset, catalog cart, RTL/LTR, mobile and reduced motion');
} finally {
  await browser?.close();
  server.kill();
}
