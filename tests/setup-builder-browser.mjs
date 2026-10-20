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
  for (let i = 0; i < 110; i++) {
    try {
      if ((await fetch(base)).ok) { ready = true; break; }
    } catch { /* Wait for Nuxt production server. */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'Production app unavailable. Run npm run build first.');
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });

  const page = await browser.newPage({ viewport: { width: 1536, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  const index = await page.goto(base + '/');
  assert.equal(index.status(), 200);
  const nav = page.getByRole('link', { name: 'Build Setup' });
  assert.equal(await nav.getAttribute('href'), '/setup-builder');
  await nav.click();
  await page.waitForURL('**/setup-builder');
  const direct = await page.request.get(base + '/setup-builder');
  assert.equal(direct.status(), 200, 'Direct SSR navigation must render without server errors');

  await page.getByRole('heading', { name: /Build Your Dream Setup/i }).waitFor();
  assert.equal(await page.locator('.studio-scene-art').count(), 1);
  assert.equal(await page.locator('.studio-hotspot').count(), 5);
  assert.ok(await page.locator('.studio-product-tile').count() >= 2);

  // Scene hotspots update the category inspector, not just the decorative artwork.
  await page.getByRole('button', { name: /Choose mouse/i }).click();
  await page.getByRole('button', { name: 'Echo Precision Mouse' }).click();
  assert.match(await page.locator('.studio-current-name').innerText(), /Echo Precision Mouse/);

  // Presets modify the active environment and persist across reload.
  await page.getByRole('button', { name: 'Cyan' }).click();
  assert.equal(
    (await page.locator('.studio-scene').getAttribute('style')).includes('#39dce8'),
    true,
  );
  await page.getByRole('button', { name: 'Save my setup' }).click();
  await page.getByRole('status').getByText(/saved in this browser/i).waitFor();
  await page.reload();
  assert.equal(
    (await page.locator('.studio-scene').getAttribute('style')).includes('#39dce8'),
    true,
  );

  await page.getByRole('button', { name: 'PC build' }).click();
  await page.getByRole('button', { name: /Processor/ }).first().click();
  await page.getByRole('button', { name: 'Intel Core i5-12400F' }).click();
  await page.getByText(/CPU socket LGA1700 does not match motherboard socket AM5/).waitFor();
  await page.getByRole('button', { name: 'AMD Ryzen 5 7600' }).click();
  assert.equal(await page.locator('.studio-report-issue.critical').count(), 0);
  await page.getByRole('button', { name: /Memory/ }).first().click();
  await page.getByRole('button', { name: '32 GB DDR4 3200 Kit' }).click();
  await page.getByText(/Motherboard needs DDR5/).waitFor();

  await page.reload();
  await page.getByText(/Motherboard needs DDR5/).waitFor();
  await page.getByRole('button', { name: 'Reset' }).click();
  assert.equal(await page.locator('.studio-report-issue.critical').count(), 0);
  await page.getByRole('button', { name: /Add 4 catalog items to cart/ }).click();
  await page.getByRole('link', { name: /View shopping cart/i }).click();
  await page.waitForURL('**/cart');
  assert.equal(await page.locator('.cart-line').count(), 4);

  await page.goto(base + '/setup-builder');
  await page.getByRole('button', { name: 'فارسی' }).click();
  await page.getByRole('heading', { name: /ستاپ رویایی خودتو بساز/ }).waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.getByRole('button', { name: 'قطعات کیس' }).first().click();
  await page.getByRole('button', { name: /پردازنده/ }).first().click();
  await page.getByRole('button', { name: 'پردازنده Intel Core i5-12400F' }).click();
  assert.ok(await page.locator('.studio-report-issue.critical').count() > 0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/setup-builder');
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true, 'RTL layout must not overflow 390px viewport',
  );
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true, 'LTR layout must not overflow 390px viewport',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(
    await page.locator('.studio-fan').first().evaluate((el) => getComputedStyle(el).animationName),
    'none',
  );
  assert.deepEqual(errors, []);
  console.log('PASS: studio navbar, SSR, hotspots, choices, lighting, persistence, compatibility, cart, RTL, responsive, reduced-motion');
} finally {
  await browser?.close();
  server.kill();
}
