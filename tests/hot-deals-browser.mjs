import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const port = 3115;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* Starting. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'Run npm run build before the hot-deals browser test.');
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  const index = await page.goto(base + '/');
  assert.equal(index.status(), 200);
  const section = page.locator('.dz-hot-deals');
  await section.getByRole('heading', { name: /Hot deals/ }).waitFor();
  assert.equal(await section.locator('.product-card').count(), 4);
  assert.equal(await section.locator('.dz-product-discount').count(), 4);
  assert.equal(await section.locator('.dz-previous-price').count(), 4);
  assert.equal(await section.locator('.dz-price-saving').count(), 4);
  await section.getByText(/Demo discounts only/).waitFor();

  const all = section.getByRole('link', { name: /View all deals/i });
  assert.equal(await all.getAttribute('href'), '/shop?collection=deals');
  await all.click();
  await page.waitForURL('**/shop?collection=deals');
  const shop = page.locator('.catalog-grid');
  assert.equal(await shop.locator('.product-card').count(), 7);
  assert.equal(await shop.locator('.dz-product-discount').count(), 7);
  await page.reload();
  assert.equal(await shop.locator('.product-card').count(), 7);

  // Cart total always uses the discounted/current price, not compareAtPrice.
  await page.getByRole('button', { name: 'Add Pulse Wireless Headset to cart' }).click();
  await page.getByRole('link', { name: 'Shopping cart' }).click();
  await page.waitForURL('**/cart');
  assert.match(await page.locator('.summary-total').innerText(), /89\.00/);

  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/shop?collection=deals']) {
      await page.goto(base + path);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true,
        `Horizontal overflow at ${width} ${path}`);
    }
  }

  await page.goto(base + '/');
  await page.getByRole('button', { name: 'فارسی' }).click();
  await page.locator('.dz-hot-deals').getByRole('heading', { name: 'تخفیف‌های داغ' }).waitFor();
  await page.locator('.dz-hot-deals').getByRole('link', { name: /مشاهده همه تخفیف‌ها/ }).click();
  await page.waitForURL('**/shop?collection=deals');
  await page.getByRole('heading', { name: 'تخفیف‌های داغ — پیشنهادهای آزمایشی' }).waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  console.log('PASS: hot deals home, valid markdowns, shop route, current cart price, mobile, RTL and EN');
} finally {
  await browser?.close();
  server.kill();
}
