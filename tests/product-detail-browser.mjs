import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const port = 3112;
const base = 'http://127.0.0.1:' + port;
const slug = 'forge-gaming-desktop-109';
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', NUXT_PUBLIC_SITE_URL: 'https://dropzone.example', NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'false', DATABASE_URL: '' },
  stdio: 'ignore',
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(base + '/shop')).ok) { ready = true; break; } }
    catch { /* Server starting */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'Run npm run build before the product browser test');
  const response = await fetch(base + '/product/' + slug);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Forge Gaming Desktop/);
  assert.match(html, /noindex,follow/);
  assert.match(html, /rel="canonical"/);
  assert.match(html, /application\/ld\+json/);
  const faResponse = await fetch(base + '/fa/product/' + slug);
  assert.equal(faResponse.status, 200);
  const persian = await faResponse.text();
  assert.match(persian, /مشخصات فنی/);
  assert.match(persian, /lang="fa"/);
  assert.equal((await fetch(base + '/product/does-not-exist-999999')).status, 404);

  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base + '/shop?category=computers&subcategory=desktops');
  const productCard = page.locator('.product-card').filter({ hasText: 'Forge Gaming Desktop' });
  await productCard.getByRole('link', { name: 'Forge Gaming Desktop', exact: true }).last().click();
  await page.waitForURL('**/product/' + slug);
  await page.getByRole('heading', { name: 'Forge Gaming Desktop', exact: true }).waitFor();
  await page.getByRole('heading', { name: 'Customer reviews' }).waitFor();
  await page.getByRole('button', { name: 'Add to demo cart' }).click();
  await page.getByRole('link', { name: 'Shopping cart' }).click();
  await page.waitForURL('**/cart');
  assert.match(await page.locator('.cart-items').innerText(), /Forge Gaming Desktop/);

  await page.goto(base + '/product/' + slug);
  await page.getByRole('button', { name: 'فارسی' }).click();
  await page.waitForURL('**/fa/product/' + slug);
  await page.getByRole('heading', { name: /کامپیوتر گیمینگ فورج/ }).waitFor();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflow, false, 'Unexpected horizontal overflow on mobile product page');
  assert.deepEqual(errors, []);
  console.log('Product details, bilingual SSR, SEO metadata, cart, and 404 smoke checks passed.');
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
