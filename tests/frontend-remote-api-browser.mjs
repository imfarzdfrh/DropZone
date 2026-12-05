// Contract smoke against a disposable HTTP API on a DIFFERENT origin.
// No PostgreSQL, credentials, payment service or real merchant backend.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const sitePort = 3147;
const apiPort = 3148;
const origin = 'http://127.0.0.1:' + sitePort;
const remote = 'http://127.0.0.1:' + apiPort;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let server;
let browser;
let failCatalog = false;
let failCart = false;
let cartQuantity = 0;
const seen = [];

const product = {
  id: 'mock-product-1',
  slug: 'mock-headset',
  title_fa: 'هدست آزمایشی API',
  title_en: 'Mock Headset',
  description_fa: 'فقط برای تست قرارداد API مستقل',
  image_url: '/api/v1/product-media/mock-headset.svg',
  image_urls: ['/api/v1/product-media/mock-headset.svg'],
  kind: 'physical',
  category_slug: 'headsets',
  category_name_fa: 'هدست',
  brand_slug: 'mockbrand',
  brand_name: 'MockBrand',
  starting_price_toman: '1200000',
  available_units: 7,
};
const variant = {
  id: 'mock-variant-1',
  sku: 'DZ-MOCK-001',
  title: 'Black',
  options: {},
  price_toman: '1500000',
  sale_price_toman: '1200000',
  available_units: 7,
};
function paginated(list, url) {
  const limit = Number(url.searchParams.get('limit') || 12);
  const page = Number(url.searchParams.get('page') || 1);
  return {
    data: list,
    pagination: { page, limit, total: list.length, totalPages: 1 },
    amountUnit: 'toman', currency: 'IRT',
  };
}
function cartDto() {
  const items = cartQuantity ? [{
    variant_id: variant.id, product_id: product.id, slug: product.slug,
    title_fa: product.title_fa, title_en: product.title_en, image_url: product.image_url,
    sku: variant.sku, variant_title: variant.title, quantity: cartQuantity,
    regular_price_toman: variant.price_toman, sale_price_toman: variant.sale_price_toman,
    unit_price_toman: variant.sale_price_toman,
    line_total_toman: String(cartQuantity * Number(variant.sale_price_toman)),
    available_units: variant.available_units, is_available: true,
  }] : [];
  return {
    data: {
      items, count: cartQuantity, subtotal_toman: String(cartQuantity * Number(variant.sale_price_toman)),
      has_inventory_issues: false, can_checkout: false,
    },
    currency: 'IRT', amountUnit: 'toman',
  };
}
function respond(res, status, payload, moreHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    ...moreHeaders,
  });
  res.end(JSON.stringify(payload));
}
const mock = createServer(async (req, res) => {
  const url = new URL(req.url || '/', remote);
  seen.push({ method: req.method, path: url.pathname, query: url.search });
  if (req.method === 'OPTIONS') return respond(res, 204, null);
  if (url.pathname === '/api/v1/product-media/mock-headset.svg') {
    res.writeHead(200, {
      'Content-Type': 'image/svg+xml',
      'Access-Control-Allow-Origin': origin,
      'Cache-Control': 'no-store',
    });
    return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#293b53"/><text x="30" y="140" fill="#ffffff" font-size="42">API Mock</text></svg>');
  }
  if (url.pathname === '/api/v1/products' && req.method === 'GET') {
    if (failCatalog) return respond(res, 503, { statusCode: 503, statusMessage: 'Unavailable' });
    const q = url.searchParams.get('q');
    const brand = url.searchParams.get('brand');
    const category = url.searchParams.get('category');
    return respond(res, 200, paginated(
      q && !'mock headset'.includes(q.toLowerCase()) ||
      brand && brand !== 'mockbrand' ||
      category && category !== 'headsets' ? [] : [product], url,
    ));
  }
  if (url.pathname === '/api/v1/products/deals') {
    return respond(res, 200, paginated([], url));
  }
  if (url.pathname === '/api/v1/categories') return respond(res, 200, { data: [{
    slug: 'headsets', name_fa: 'هدست', name_en: 'Headsets', image_url: null,
  }] });
  if (url.pathname === '/api/v1/brands') return respond(res, 200, { data: [{
    slug: 'mockbrand', name: 'MockBrand', logo_url: null,
  }] });
  if (url.pathname === '/api/v1/products/mock-headset') {
    return respond(res, 200, { data: {
      ...product, specifications: { connection: 'USB' }, variants: [variant],
    }, currency: 'IRT', amountUnit: 'toman' });
  }
  if (url.pathname === '/api/v1/cart' && req.method === 'GET') {
    if (failCart) return respond(res, 503, { statusCode: 503, statusMessage: 'Cart unavailable' });
    return respond(res, 200, cartDto());
  }
  if (url.pathname === '/api/v1/cart/items' && req.method === 'POST' ||
      url.pathname === '/api/v1/cart/items/mock-variant-1' && req.method === 'PUT') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body;
    try { body = JSON.parse(raw); } catch { return respond(res, 400, { statusMessage: 'Invalid JSON' }); }
    if (req.method === 'POST') {
      if (body.variant_id !== variant.id) return respond(res, 400, { statusMessage: 'Invalid variant' });
      cartQuantity += body.quantity || 1;
    } else cartQuantity = body.quantity;
    if (!Number.isSafeInteger(cartQuantity) || cartQuantity < 0 || cartQuantity > 7) {
      return respond(res, 409, { statusMessage: 'Out of stock' });
    }
    return respond(res, 200, cartDto());
  }
  return respond(res, 404, { statusMessage: 'Unknown route' });
});

try {
  await new Promise((resolve, reject) => {
    mock.once('error', reject);
    mock.listen(apiPort, '127.0.0.1', resolve);
  });
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(sitePort), HOST: '127.0.0.1',
      DATABASE_URL: '',
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
      NUXT_PUBLIC_COMMERCE_API_BASE_URL: remote,
    },
    stdio: 'ignore',
  });
  let ready = false;
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(origin + '/')).ok) { ready = true; break; } } catch { /* booting */ }
    await sleep(200);
  }
  assert.ok(ready, 'Production Nuxt did not start without database');
  browser = await chromium.launch({
    headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // Ignore health probes. Both home sections must consume one SSR response,
  // and hydration must not issue another product-list request.
  const beforeHome = seen.length;
  await page.goto(origin + '/');
  await page.locator('.dz-spotlight-frame').waitFor();
  await page.locator('.dz-live-home .dz-live-card').first().waitFor();
  await page.waitForLoadState('networkidle');
  const homeReads = seen.slice(beforeHome).filter(x =>
    x.method === 'GET' && x.path === '/api/v1/products' &&
    new URLSearchParams(x.query).get('limit') === '8');
  assert.equal(homeReads.length, 1, 'Spotlight and latest products must share one request');
  assert.match(await page.locator('.dz-spotlight-frame').innerText(), /Mock Headset/);
  assert.equal(await page.locator('.dz-spotlight-frame img').last().getAttribute('src'), remote + '/api/v1/product-media/mock-headset.svg');
  const beforeShop = seen.length;
  await page.goto(origin + '/shop');
  await page.getByRole('heading', { name: 'Shop gaming gear' }).waitFor();
  const card = page.locator('.dz-live-card').first();
  await card.waitFor();
  assert.match(await card.innerText(), /Mock Headset/);
  await page.waitForLoadState('networkidle');
  assert.equal(seen.slice(beforeShop).filter(x => x.method === 'GET' && x.path === '/api/v1/cart').length,
    1, 'Header and product cards must not duplicate a successful initial cart read');
  assert.match(await card.locator('img').getAttribute('src'), /^http:\/\/127\.0\.0\.1:3148\/api\/v1\/product-media\//);

  await page.locator('#live-brand').selectOption('mockbrand');
  await page.waitForURL(/brand=mockbrand/);
  await page.waitForFunction(() => document.querySelector('.dz-live-card')?.textContent?.includes('Mock Headset'));
  assert.ok(seen.some((x) => x.path === '/api/v1/products' && x.query.includes('brand=mockbrand')));

  await card.getByRole('button', { name: /Add .* to cart/i }).click();
  await page.goto(origin + '/cart');
  await page.getByRole('heading', { name: 'Mock Headset' }).waitFor();
  assert.equal(cartQuantity, 1);
  assert.ok(await page.locator('.dzcx-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 20);
  await page.waitForFunction(() => {
    const img = document.querySelector('.dzcx-hero-image');
    return img?.complete && img.naturalWidth > 0 && img.currentSrc.endsWith('/cart-showcase.webp');
  });
  const blockedArtwork = '**/images/cart/cart-showcase.webp';
  await page.route(blockedArtwork, route => route.fulfill({ status: 404, body: '' }));
  await page.reload();
  await page.waitForFunction(() => {
    const img = document.querySelector('.dzcx-hero-image');
    return img?.complete && img.naturalWidth > 0 && img.currentSrc.endsWith('/cart-showcase.png');
  });
  await page.unroute(blockedArtwork);
  const reviewLink = page.getByRole('link', { name: /Review live cart without payment/i });
  await reviewLink.waitFor();
  assert.equal(await reviewLink.getAttribute('href'), '/checkout');

  await page.goto(origin + '/products/mock-headset');
  await page.getByRole('heading', { name: 'Mock Headset', exact: true }).waitFor();
  await page.locator('.dz-live-variants').waitFor();
  assert.ok(await page.locator('.dz-live-detail').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 28);
  // Prices may change after visiting /cart: checkout MUST refetch before displaying
  // the subtotal, rather than trusting a cached client cart.
  const previousReads = seen.filter((entry) => entry.path === '/api/v1/cart' && entry.method === 'GET').length;
  variant.sale_price_toman = '1100000';
  await page.goto(origin + '/checkout');
  await page.getByRole('heading', { name: 'Review your live cart' }).waitFor();
  await page.locator('.dz-live-preview-item').first().waitFor();
  assert.ok(await page.locator('.dz-live-preview-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 24);
  assert.match(await page.locator('.dz-live-preview-item').first().innerText(), /Mock Headset/);
  await page.waitForFunction(() => document.querySelector('.dz-live-preview-sum')?.textContent?.includes('1,100,000'));
  assert.ok(seen.filter((entry) => entry.path === '/api/v1/cart' && entry.method === 'GET').length > previousReads,
    'Checkout must revalidate the authoritative cart on entry');
  assert.equal(await page.getByRole('button', { name: /Payment unavailable/i }).isDisabled(), true);
  assert.equal(await page.locator('.dz-live-preview input').count(), 0,
    'Real checkout preview must never request contact or payment details');
  assert.equal(await page.getByRole('link', { name: /Edit cart \/ quantities/i }).getAttribute('href'), '/cart');

  // During an API outage the preview must hide previously cached price details;
  // a successful explicit retry should restore the fresh quote.
  failCart = true;
  await page.reload();
  await page.getByRole('alert').getByText('Your latest cart could not be verified').waitFor();
  assert.equal(await page.locator('.dz-live-preview-sum').count(), 0,
    'Failed revalidation must not leave stale totals visible');
  failCart = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.waitForFunction(() => document.querySelector('.dz-live-preview-sum')?.textContent?.includes('1,100,000'));

  // A failing external API must NOT silently display demo inventory or sample prices.
  failCatalog = true;
  await page.goto(origin + '/shop');
  await page.getByRole('heading', { name: 'Could not load the catalog' }).waitFor();
  assert.equal(await page.locator('.product-card').count(), 0);
  failCatalog = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.locator('.dz-live-card').first().waitFor();

  assert.ok(seen.some((x) => x.path === '/api/v1/cart/items' && x.method === 'POST'));
  assert.deepEqual(errors, []);
  console.log('PASS remote Commerce API: SSR storefront, media, live filter, cart, read-only checkout review, payment lock and outage/retry; no database');
} finally {
  await browser?.close();
  server?.kill('SIGTERM');
  await new Promise((resolve) => mock.close(resolve));
}
