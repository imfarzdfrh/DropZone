// Test checkout readiness on the disposable GitHub Actions database only.
// This suite MUST NEVER create an order, reserve stock or simulate payment.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import postgres from 'postgres'

const connection = process.env.DROPZONE_TEST_DATABASE_URL
if (!connection || new URL(connection).pathname !== '/dropzone_ci') {
  throw new Error('Checkout readiness integration requires disposable /dropzone_ci database')
}
const sql = postgres(connection, { max: 1, connect_timeout: 5, prepare: false })
const port = 3163
const base = 'http://127.0.0.1:' + port
const customerToken = 'preflight_checkout_customer_ci_20261107'.padEnd(43, '_')
const adminToken = 'preflight_checkout_admin_ci_20261107'.padEnd(43, '_')
const guestToken = 'preflight_checkout_cart_ci_20261107'.padEnd(43, '_')
const hash = value => createHash('sha256').update(value).digest('hex')
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let server
function request(path, { cookie, method = 'GET', body, origin = base } = {}) {
  return fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method === 'GET' ? {} : { Origin: origin, 'Content-Type': 'application/json' }),
    },
    ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
  })
}
const customerCookie = 'dz_customer_session=' + customerToken
const adminCookie = 'dz_admin_session=' + adminToken
const apiPath = '/api/v1/checkout/readiness'
try {
  for (const file of [
    '001_commerce_foundation.sql',
    '002_commerce_admin.sql',
    '003_product_media_gallery.sql',
    '004_live_carts.sql',
    '005_customer_auth.sql',
    '006_customer_recovery.sql',
    '007_customer_profile.sql',
    '009_product_approval_audit.sql',
  ]) {
    await sql.unsafe(readFileSync('server/db/migrations/' + file, 'utf8'))
  }

  const [category] = await sql`
    INSERT INTO commerce_categories (slug, name_fa)
    VALUES ('preflight-ci-category','دسته آزمون تسویه') RETURNING id
  `
  const [product] = await sql`
    INSERT INTO commerce_products
      (category_id,slug,title_fa,kind,status,image_url,image_urls,specifications)
    VALUES (
      ${category.id},'preflight-ci-product','کالای آزمون', 'physical','active',
      'https://example.test/real-model.png',
      '["https://example.test/real-model.png"]'::jsonb,
      '{"model":"PRE-1"}'::jsonb
    ) RETURNING id
  `
  const [variant] = await sql`
    INSERT INTO commerce_product_variants
      (product_id,sku,title,price_toman,sale_price_toman,stock_on_hand)
    VALUES (${product.id},'DZ-PREFLIGHT-CI-1','مدل تست',500000,450000,10)
    RETURNING id
  `
  const [customer] = await sql`
    INSERT INTO commerce_customers (email,full_name)
    VALUES ('preflight-user@example.test','Example checkout') RETURNING id
  `
  await sql`
    INSERT INTO commerce_customer_credentials (customer_id,password_hash)
    VALUES (${customer.id}, 'ci-only-not-a-valid-password')
  `
  await sql`
    INSERT INTO commerce_customer_sessions (customer_id,token_hash,expires_at)
    VALUES (${customer.id},${hash(customerToken)},now()+interval '2 hours')
  `
  const [cart] = await sql`
    INSERT INTO commerce_cart_sessions (customer_id,token_hash,expires_at)
    VALUES (${customer.id},${hash(guestToken)},now()+interval '7 days')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_cart_items (cart_id,variant_id,quantity)
    VALUES (${cart.id},${variant.id},2)
  `
  const [admin] = await sql`
    INSERT INTO commerce_admins (email,name,password_hash)
    VALUES ('preflight-admin@example.test','Preflight reviewer','ci-only') RETURNING id
  `
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id,token_hash,expires_at)
    VALUES (${admin.id},${hash(adminToken)},now()+interval '2 hours')
  `
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env, DATABASE_URL: connection, HOST: '127.0.0.1',
      PORT: String(port), DROPZONE_ADMIN_ORIGIN: base,
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
      NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED: 'true',
      DROPZONE_SANDBOX_ORDERS_ENABLED: 'false',
    },
    stdio: 'ignore',
  })
  let healthy = false
  for (let i = 0; i < 120; i++) {
    try { if ((await request('/api/v1/health/ready')).ok) { healthy = true; break } }
    catch { /* still starting */ }
    await sleep(150)
  }
  assert.ok(healthy, 'Nuxt server was not ready')

  assert.equal((await request(apiPath)).status, 401, 'anonymous requests are forbidden')
  assert.equal((await request(apiPath, { cookie: 'dz_commerce_cart=' + guestToken })).status, 401,
    'guest cart token cannot access owned checkout readiness')
  const initialResponse = await request(apiPath, { cookie: customerCookie })
  assert.equal(initialResponse.status, 200, await initialResponse.clone().text())
  assert.match(initialResponse.headers.get('cache-control') || '', /no-store/)
  const initial = (await initialResponse.json()).data
  assert.equal(initial.customer_email_verified, false)
  assert.equal(initial.items.length, 1)
  assert.equal(initial.items[0].quantity, 2)
  assert.equal(initial.items[0].unit_price_toman, '450000')
  assert.equal(initial.subtotal_toman, '900000')
  assert.equal(initial.items[0].approval_status, 'unreviewed')
  assert.ok(initial.items[0].reasons.includes('approval_missing'))
  assert.ok(initial.blockers.includes('email_not_verified'))
  assert.ok(initial.blockers.includes('shipping_quote_unavailable'))
  assert.ok(initial.blockers.includes('payment_gateway_unavailable'))
  assert.equal(initial.order_creation_enabled, false)
  assert.equal(initial.stock_reserved, false)

  await sql`
    UPDATE commerce_customer_credentials SET email_verified_at = now()
    WHERE customer_id = ${customer.id}
  `
  const reviewPath = '/api/v1/admin/product-approvals/' + product.id
  // Catalog review must agree with effective checkout prices and public visibility.
  const queuePath = '/api/v1/admin/catalog-review?q=preflight-ci-product'
  assert.equal((await request(queuePath)).status, 401)
  const readQueue = async (path = queuePath) => {
    const response = await request(path, { cookie: adminCookie })
    assert.equal(response.status, 200)
    assert.match(response.headers.get('cache-control') || '', /no-store/)
    return response.json()
  }
  const queueBefore = await readQueue()
  assert.equal(queueBefore.data.length, 1)
  assert.equal(queueBefore.data[0].has_priced_stock, true)
  assert.equal(queueBefore.data[0].category_active, true)
  await sql`UPDATE commerce_product_variants SET sale_price_toman = 0 WHERE id = ${variant.id}`
  const zeroPriceQueue = await readQueue()
  assert.equal(zeroPriceQueue.data[0].has_priced_stock, false)
  assert.equal(zeroPriceQueue.summary.visual_catalog_candidates,
    queueBefore.summary.visual_catalog_candidates - 1)
  const zeroPriceReview = await request(reviewPath, { cookie: adminCookie })
  assert.equal(zeroPriceReview.status, 200)
  const zeroPriceSnapshot = (await zeroPriceReview.json()).data
  assert.equal(zeroPriceSnapshot.ready_for_review, false)
  assert.equal(zeroPriceSnapshot.checks.priced_and_available_variant, false)
  await sql`UPDATE commerce_product_variants SET sale_price_toman = 450000 WHERE id = ${variant.id}`
  await sql`UPDATE commerce_categories SET is_active = false WHERE id = ${category.id}`
  const hiddenQueue = await readQueue(queuePath + '&issue=inactive')
  assert.equal(hiddenQueue.data.length, 1)
  assert.equal(hiddenQueue.data[0].category_active, false)
  assert.equal(hiddenQueue.summary.visual_catalog_candidates,
    queueBefore.summary.visual_catalog_candidates - 1)
  assert.equal(hiddenQueue.summary.active_products, queueBefore.summary.active_products - 1)
  await sql`UPDATE commerce_categories SET is_active = true WHERE id = ${category.id}`
  assert.equal((await readQueue(queuePath + '&issue=inactive')).data.length, 0)
  const adminReview = await request(reviewPath, { cookie: adminCookie })
  assert.equal(adminReview.status, 200)
  const readyFingerprint = (await adminReview.json()).data.fingerprint
  assert.equal((await request(reviewPath, {
    cookie: adminCookie, method: 'POST',
    body: {
      action: 'approve', fingerprint: readyFingerprint,
      supplier_name: 'Verified CI shop', supplier_reference: 'INVOICE-PREFLIGHT-01',
      review_note: 'Checked actual model, supply, and fulfillment arrangements.',
      image_rights_confirmed: true, price_stock_confirmed: true,
      specifications_confirmed: true, fulfillment_confirmed: true,
    },
  })).status, 200)
  const approvedResponse = await request(apiPath, { cookie: customerCookie })
  assert.equal(approvedResponse.status, 200)
  const approved = (await approvedResponse.json()).data
  assert.equal(approved.customer_email_verified, true)
  assert.equal(approved.items[0].approval_status, 'approved')
  assert.deepEqual(approved.items[0].reasons, [])
  assert.equal(approved.items_verified, true)
  assert.equal(approved.order_creation_enabled, false,
    'all approved items must not silently enable real checkout')
  assert.equal(approved.payment_gateway_ready, false)
  assert.equal(approved.shipping_quote_ready, false)

  await sql`
    UPDATE commerce_product_variants
    SET price_toman=600000,sale_price_toman=530000,updated_at=now()
    WHERE id = ${variant.id}
  `
  const changed = (await (await request(apiPath, { cookie: customerCookie })).json()).data
  assert.equal(changed.subtotal_toman, '1060000')
  assert.ok(changed.items[0].reasons.includes('approval_stale'),
    'a price edit must invalidate the previously approved purchase readiness')
  assert.equal(changed.items_verified, false)

  await sql`
    UPDATE commerce_product_variants SET stock_reserved=9,updated_at=now()
    WHERE id = ${variant.id}
  `
  const lowStock = (await (await request(apiPath, { cookie: customerCookie })).json()).data
  assert.equal(lowStock.items[0].available_units, 1)
  assert.ok(lowStock.items[0].reasons.includes('stock_unavailable'),
    'only stock-on-hand minus reserved stock is available')
  assert.equal(lowStock.order_creation_enabled, false)

  const [quantity] = await sql`
    SELECT stock_reserved FROM commerce_product_variants WHERE id = ${variant.id}
  `
  const [orderCount] = await sql`
    SELECT COUNT(*)::integer AS count FROM commerce_orders
    WHERE customer_id = ${customer.id}
  `
  assert.equal(quantity.stock_reserved, 9, 'readiness never reserves any extra units')
  assert.equal(orderCount.count, 0, 'readiness never creates a production order')
  console.log('PASS: authenticated checkout preflight, seller approvals, prices, reserved stock and no-charge invariants')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
