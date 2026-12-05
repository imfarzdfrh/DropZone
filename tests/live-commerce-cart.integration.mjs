// Disposable PostgreSQL + production Nitro regression; never target personal/dev DB.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'
import { createHash } from 'node:crypto'

const db = process.env.DROPZONE_TEST_DATABASE_URL
if (!db || new URL(db).pathname !== '/dropzone_ci') {
  throw new Error('Require disposable /dropzone_ci PostgreSQL only')
}
const sql = postgres(db, { max: 1, prepare: false, connect_timeout: 5 })
const port = 3120
const base = 'http://127.0.0.1:' + port
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let server

async function request(path, { method = 'GET', cookie = '', payload, origin = base } = {}) {
  const headers = { ...(cookie ? { Cookie: cookie } : {}) }
  if (method !== 'GET') {
    headers.Origin = origin
    headers['Content-Type'] = 'application/json'
  }
  return fetch(base + path, {
    method,
    headers,
    ...(method !== 'GET' ? { body: JSON.stringify(payload) } : {}),
  })
}

try {
  await sql.unsafe(readFileSync('server/db/migrations/001_commerce_foundation.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/002_commerce_admin.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/004_live_carts.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/004_live_carts.sql', 'utf8'))
  // Seed a guest cart before 005 to prove the owner-column migration preserves it.
  const [category] = await sql`
    INSERT INTO commerce_categories (slug, name_fa, name_en)
    VALUES ('cart-ci-category', 'دسته سبد خرید', 'Cart test category')
    RETURNING id
  `
  const [product] = await sql`
    INSERT INTO commerce_products
      (category_id, slug, title_fa, title_en, kind, status)
    VALUES (${category.id}, 'cart-ci-headset', 'هدست تستی', 'Cart CI Headset', 'physical', 'active')
    RETURNING id
  `
  const [variant] = await sql`
    INSERT INTO commerce_product_variants
      (product_id, sku, title, price_toman, sale_price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-CART-CI-001', 'White', 15000000, 12000000, 9)
    RETURNING id
  `
  const [soldOut] = await sql`
    INSERT INTO commerce_product_variants
      (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-CART-CI-002', 'Out', 1000000, 0)
    RETURNING id
  `
  const migrationProbeToken = 'S'.repeat(43)
  const migrationProbeHash = createHash('sha256').update(migrationProbeToken).digest('hex')
  const [migrationProbeCart] = await sql`
    INSERT INTO commerce_cart_sessions (token_hash, expires_at)
    VALUES (${migrationProbeHash}, now() + interval '30 days')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
    VALUES (${migrationProbeCart.id}, ${variant.id}, 1)
  `
  // A disabled category must never expose an active product via public listing or detail.
  const [hiddenCategory] = await sql`
    INSERT INTO commerce_categories (slug, name_fa, is_active)
    VALUES ('cart-ci-disabled-category', 'دسته مخفی', false)
    RETURNING id
  `
  const [hiddenProduct] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, kind, status)
    VALUES (${hiddenCategory.id}, 'cart-ci-hidden-item', 'محصول مخفی', 'physical', 'active')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${hiddenProduct.id}, 'DZ-CART-HIDDEN-001', 'Hidden item', 50000, 8)
  `
  const [admin] = await sql`
    INSERT INTO commerce_admins (email, name, password_hash)
    VALUES ('cart-ci-admin@example.test', 'Readiness test admin', 'never-used-in-this-test')
    RETURNING id
  `
  const adminToken = 'A'.repeat(43)
  const tokenHash = createHash('sha256').update(adminToken).digest('hex')
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id, token_hash, expires_at)
    VALUES (${admin.id}, ${tokenHash}, now() + interval '1 hour')
  `
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env, DATABASE_URL: db,
      PORT: String(port), HOST: '127.0.0.1',
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
    },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/api/v1/health/ready')).ok) { ready = true; break }
    } catch { /* booting */ }
    await sleep(150)
  }
  assert.ok(ready, 'Commerce server failed to boot')
  const firstAddWithoutOwnerMigration = await request('/api/v1/cart/items', {
    method: 'POST', payload: { variant_id: variant.id, quantity: 1 },
  })
  assert.equal(firstAddWithoutOwnerMigration.status, 503,
    'A new guest cart must not be created against a schema missing customer_id')
  const migrationProbeCookie = 'dz_commerce_cart=' + migrationProbeToken
  const beforeOwnerMigration = await request('/api/v1/cart', { cookie: migrationProbeCookie })
  assert.equal(beforeOwnerMigration.status, 503, 'Missing cart-owner migration must fail with an actionable status')
  const migrationError = await beforeOwnerMigration.json()
  assert.ok(migrationError.statusMessage.includes('005_customer_auth.sql'))
  await sql.unsafe(readFileSync('server/db/migrations/005_customer_auth.sql', 'utf8'))
  const afterOwnerMigration = await request('/api/v1/cart', { cookie: migrationProbeCookie })
  assert.equal(afterOwnerMigration.status, 200)
  const restoredGuestCart = (await afterOwnerMigration.json()).data
  assert.equal(restoredGuestCart.count, 1, 'Applying migration 005 must preserve existing guest cart rows')
  assert.equal(restoredGuestCart.subtotal_toman, '12000000')
  const listingResponse = await request('/api/v1/products?limit=48')
  assert.equal(listingResponse.status, 200)
  const listed = await listingResponse.json()
  assert.equal(listed.data.some(item => item.slug === 'cart-ci-hidden-item'), false)
  assert.equal((await request('/api/v1/products/cart-ci-hidden-item')).status, 404)
  assert.equal((await request('/api/v1/admin/readiness')).status, 401, 'Readiness must require authenticated admin')
  const readinessRes = await request('/api/v1/admin/readiness', { cookie: 'dz_admin_session=' + adminToken })
  assert.equal(readinessRes.status, 200)
  assert.match(readinessRes.headers.get('cache-control') || '', /no-store/)
  const readiness = (await readinessRes.json()).data
  assert.equal(readiness.launch_ready, false)
  // Other checks in this shared disposable CI database may have seeded
  // additional active categories/products; test relative visibility, not totals.
  assert.ok(readiness.catalog.active_categories >= 1)
  assert.ok(readiness.catalog.published_products >= 1)
  assert.ok(readiness.catalog.in_stock_products >= 1)
  assert.ok(readiness.catalog.priced_in_stock_products >= 1)
  assert.ok(readiness.catalog.products_without_cover >= 1)
  // Stock with a placeholder zero price must NOT pass the catalogue readiness gate.
  await sql`UPDATE commerce_product_variants
    SET sale_price_toman = NULL, price_toman = 0 WHERE id = ${variant.id}`
  const withoutPrice = (await (await request('/api/v1/admin/readiness', {
    cookie: 'dz_admin_session=' + adminToken,
  })).json()).data
  assert.equal(withoutPrice.catalog.in_stock_products, readiness.catalog.in_stock_products)
  assert.equal(withoutPrice.catalog.priced_in_stock_products, readiness.catalog.priced_in_stock_products - 1)
  assert.equal(withoutPrice.catalog.unpriced_in_stock_products, readiness.catalog.unpriced_in_stock_products + 1)
  assert.equal(withoutPrice.catalog.catalog_candidates, readiness.catalog.catalog_candidates)
  await sql`UPDATE commerce_product_variants
    SET price_toman = 15000000, sale_price_toman = 12000000 WHERE id = ${variant.id}`
  // A real cover plus positive price and stock only makes a manual-review candidate.
  await sql`UPDATE commerce_products SET image_url = 'https://example.test/headset.jpg'
    WHERE id = ${product.id}`
  const withCover = (await (await request('/api/v1/admin/readiness', {
    cookie: 'dz_admin_session=' + adminToken,
  })).json()).data
  assert.equal(withCover.catalog.catalog_candidates, readiness.catalog.catalog_candidates + 1)
  const adminList = await request('/api/v1/admin/products?q=cart-ci-headset', {
    cookie: 'dz_admin_session=' + adminToken,
  })
  assert.equal(adminList.status, 200)
  const adminProducts = (await adminList.json()).data
  const adminCandidate = adminProducts.find(item => item.slug === 'cart-ci-headset')
  assert.ok(adminCandidate)
  assert.equal(adminCandidate.catalog_candidate, true)
  await sql`UPDATE commerce_product_variants
    SET sale_price_toman = NULL, price_toman = 0 WHERE id = ${variant.id}`
  const unpricedProducts = (await (await request('/api/v1/admin/products?q=cart-ci-headset', {
    cookie: 'dz_admin_session=' + adminToken,
  })).json()).data
  assert.equal(unpricedProducts.find(item => item.slug === 'cart-ci-headset').catalog_candidate, false)
  await sql`UPDATE commerce_product_variants
    SET price_toman = 15000000, sale_price_toman = 12000000 WHERE id = ${variant.id}`
  await sql`UPDATE commerce_products SET image_url = NULL WHERE id = ${product.id}`
  await sql`UPDATE commerce_categories SET is_active = true WHERE id = ${hiddenCategory.id}`
  const newlyVisible = (await (await request('/api/v1/admin/readiness', {
    cookie: 'dz_admin_session=' + adminToken,
  })).json()).data
  await sql`UPDATE commerce_categories SET is_active = false WHERE id = ${hiddenCategory.id}`
  for (const field of ['active_categories', 'published_products', 'in_stock_products', 'products_without_cover']) {
    assert.equal(newlyVisible.catalog[field], readiness.catalog[field] + 1, field + ' must exclude inactive categories')
  }
  assert.equal(newlyVisible.catalog.priced_in_stock_products, readiness.catalog.priced_in_stock_products + 1)
  assert.equal(newlyVisible.catalog.catalog_candidates, readiness.catalog.catalog_candidates,
    'A stocked and priced product with no cover is not a catalog candidate')
  assert.equal(readiness.checks.find(check => check.key === 'customer_auth').ready, false)
  assert.equal(readiness.checks.find(check => check.key === 'verified_payment').ready, false)
  const blank = await request('/api/v1/cart')
  assert.equal(blank.status, 200)
  assert.equal(blank.headers.get('cache-control'), 'private, no-store')
  const initial = await blank.json()
  assert.deepEqual(initial.data.items, [])
  assert.equal(initial.data.count, 0)
  assert.equal(initial.data.can_checkout, false)
  assert.equal(initial.currency, 'IRT')

  assert.equal((await request('/api/v1/cart/items', {
    method: 'POST', payload: { variant_id: variant.id, quantity: 1 }, origin: 'https://evil.example',
  })).status, 403)
  assert.equal((await request('/api/v1/cart/items', {
    method: 'POST', payload: { variant_id: variant.id, quantity: 21 },
  })).status, 400)
  assert.equal((await request('/api/v1/cart/items', {
    method: 'POST', payload: { variant_id: soldOut.id, quantity: 1 },
  })).status, 409)
  const added = await request('/api/v1/cart/items', {
    method: 'POST', payload: { variant_id: variant.id, quantity: 2 },
  })
  assert.equal(added.status, 200)
  const cookie = added.headers.get('set-cookie')?.split(';')[0]
  assert.match(cookie || '', /^dz_commerce_cart=[A-Za-z0-9_-]{43}$/)
  assert.match(added.headers.get('set-cookie'), /httponly/i)
  assert.match(added.headers.get('set-cookie'), /samesite=strict/i)
  let cart = (await added.json()).data
  assert.equal(cart.count, 2)
  assert.equal(cart.subtotal_toman, '24000000')
  assert.equal(cart.items[0].regular_price_toman, '15000000')
  assert.equal(cart.items[0].sale_price_toman, '12000000')
  assert.equal(cart.items[0].line_total_toman, '24000000')
  assert.equal(cart.can_checkout, false)
  assert.equal((await (await request('/api/v1/cart', { cookie })).json()).data.count, 2)
  assert.equal((await (await request('/api/v1/cart')).json()).data.count, 0, 'new visitor must be isolated')
  assert.equal((await request('/api/v1/cart/items', {
    method: 'POST', cookie, payload: { variant_id: variant.id, quantity: 8 },
  })).status, 409)

  const addedAgain = await request('/api/v1/cart/items', {
    method: 'POST', cookie, payload: { variant_id: variant.id, quantity: 1 },
  })
  assert.equal(addedAgain.status, 200)
  cart = (await addedAgain.json()).data
  assert.equal(cart.count, 3, 'adding the same variant again must increment its quantity')
  assert.equal(cart.items[0].quantity, 3)
  assert.equal(cart.subtotal_toman, '36000000')
  const stock = await sql`SELECT stock_reserved FROM commerce_product_variants WHERE id = ${variant.id}`
  assert.equal(stock[0].stock_reserved, 0, 'a cart must not reserve stock')

  // Price changes are server-owned and reflected in subsequent cart reads.
  await sql`
    UPDATE commerce_product_variants SET sale_price_toman = 11000000
    WHERE id = ${variant.id}
  `
  cart = (await (await request('/api/v1/cart', { cookie })).json()).data
  assert.equal(cart.subtotal_toman, '33000000')
  assert.equal(cart.items[0].unit_price_toman, '11000000')

  // A zero effective price must keep the line visible but unavailable.
  await sql`UPDATE commerce_product_variants SET sale_price_toman = 0 WHERE id = ${variant.id}`
  const unpricedCart = (await (await request('/api/v1/cart', { cookie })).json()).data
  assert.equal(unpricedCart.count, 3)
  assert.equal(unpricedCart.items[0].is_available, false)
  assert.equal(unpricedCart.has_inventory_issues, true)
  assert.equal(unpricedCart.can_checkout, false)
  await sql`UPDATE commerce_product_variants SET sale_price_toman = 11000000 WHERE id = ${variant.id}`


  // Inventory changes do not silently hide cart lines and cannot be purchased.
  await sql`
    UPDATE commerce_product_variants SET stock_on_hand = 1
    WHERE id = ${variant.id}
  `
  cart = (await (await request('/api/v1/cart', { cookie })).json()).data
  assert.equal(cart.items[0].is_available, false)
  assert.equal(cart.has_inventory_issues, true)
  const reduceAfterStockDrop = await request('/api/v1/cart/items/' + variant.id, {
    method: 'PUT', cookie, payload: { quantity: 2 },
  })
  assert.equal(reduceAfterStockDrop.status, 200, 'decreasing a stale line must remain possible')
  let reducedCart = (await reduceAfterStockDrop.json()).data
  assert.equal(reducedCart.items[0].quantity, 2)
  assert.equal(reducedCart.items[0].is_available, false)
  const reduceToAvailable = await request('/api/v1/cart/items/' + variant.id, {
    method: 'PUT', cookie, payload: { quantity: 1 },
  })
  assert.equal(reduceToAvailable.status, 200)
  reducedCart = (await reduceToAvailable.json()).data
  assert.equal(reducedCart.items[0].quantity, 1)
  assert.equal(reducedCart.items[0].is_available, true)
  assert.equal((await request('/api/v1/cart/items/' + variant.id, {
    method: 'PUT', cookie, payload: { quantity: 2 },
  })).status, 409, 'increasing above available stock must still be rejected')
  assert.equal((await request('/api/v1/cart/items/' + variant.id, {
    method: 'PUT', cookie, payload: { quantity: 0 }, origin: 'https://evil.example',
  })).status, 403)
  const removed = await request('/api/v1/cart/items/' + variant.id, {
    method: 'PUT', cookie, payload: { quantity: 0 },
  })
  assert.equal(removed.status, 200)
  assert.equal((await removed.json()).data.count, 0)

  const [inactiveVariant] = await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-CART-CI-INACTIVE', 'Will be deactivated', 9000000, 3)
    RETURNING id
  `
  const inactiveAdded = await request('/api/v1/cart/items', {
    method: 'POST', cookie, payload: { variant_id: inactiveVariant.id, quantity: 2 },
  })
  assert.equal(inactiveAdded.status, 200)
  await sql`UPDATE commerce_product_variants SET is_active = false WHERE id = ${inactiveVariant.id}`
  const reduceInactive = await request('/api/v1/cart/items/' + inactiveVariant.id, {
    method: 'PUT', cookie, payload: { quantity: 1 },
  })
  assert.equal(reduceInactive.status, 200, 'decreasing an inactive variant must remain possible')
  assert.equal((await reduceInactive.json()).data.items[0].is_available, false)
  const removeInactive = await request('/api/v1/cart/items/' + inactiveVariant.id, {
    method: 'PUT', cookie, payload: { quantity: 0 },
  })
  assert.equal(removeInactive.status, 200)
  assert.equal((await removeInactive.json()).data.count, 0)

  const html = await (await request('/cart')).text()
  assert.match(html, /dz-commerce-cart/)
  assert.match(html, /Shopping cart|سبد خرید|shopping cart/i)
  assert.doesNotMatch(html, /walletBalance/)
  // Real checkout shows a server-cart preview, never a payment or contact form.
  const preview = await request('/checkout', { cookie })
  assert.equal(preview.status, 200)
  assert.match(preview.headers.get('content-type') || '', /text\/html/)
  const previewHtml = await preview.text()
  assert.match(previewHtml, /PRE-CHECKOUT|پیش‌نمایش سفارش|Review your live cart/)
  assert.match(previewHtml, /Payment unavailable|پرداخت فعلاً در دسترس نیست|Loading live prices|Verifying the latest cart|در حال تأیید آخرین وضعیت سبد/)
  assert.doesNotMatch(previewHtml, /name="card_number"|name="cvv"|name="payment_token"/)

  const pdp = await (await request('/products/cart-ci-headset')).text()
  assert.match(pdp, /Add to cart|افزودن به سبد/)
  console.log('PASS: catalog visibility, admin readiness access, DB cart operations, pricing, stock, SSR, no checkout.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
