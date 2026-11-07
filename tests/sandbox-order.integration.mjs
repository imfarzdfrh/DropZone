// Stage 9: sandbox order lifecycles on DISPOSABLE PostgreSQL only.
// Intentionally never touches the developer's regular commerce database.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'

const db = process.env.DROPZONE_TEST_DATABASE_URL
if (!db || new URL(db).pathname !== '/dropzone_ci')
  throw new Error('Sandbox order tests require disposable /dropzone_ci')
const sql = postgres(db, { max: 1, prepare: false, connect_timeout: 5 })
const base = 'http://127.0.0.1:3169'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let server
const key = id => ('stage9-sandbox-request-' + id)
const digest = value => createHash('sha256').update(value).digest('hex')
const request = (path, { method = 'GET', cookie, origin = base, body } = {}) =>
  fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method === 'POST' ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
    },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  })

async function newCustomer(email, cookieValue) {
  const [user] = await sql`
    INSERT INTO commerce_customers (email, full_name)
    VALUES (${email}, 'Sandbox test user') RETURNING id
  `
  await sql`
    INSERT INTO commerce_customer_credentials (customer_id, password_hash)
    VALUES (${user.id}, 'not-used-by-this-test')
  `
  await sql`
    INSERT INTO commerce_customer_sessions (customer_id, token_hash, expires_at)
    VALUES (${user.id}, ${digest(cookieValue)}, now() + interval '1 hour')
  `
  const cartCookie = cookieValue.replace(/A/g, 'G').replace(/B/g, 'H')
  const [cart] = await sql`
    INSERT INTO commerce_cart_sessions (customer_id, token_hash, expires_at)
    VALUES (${user.id}, ${digest(cartCookie)}, now() + interval '1 day')
    RETURNING id
  `
  return { id: user.id, cookie: 'dz_customer_session=' + cookieValue, cartId: cart.id }
}
const postOrder = (who, name, amount = '200000', extra = {}) => request('/api/v1/sandbox/orders', {
  method: 'POST', cookie: who.cookie,
  body: { idempotency_key: key(name), expected_subtotal_toman: amount }, ...extra,
})
const settle = (who, id, outcome) => request('/api/v1/sandbox/orders/' + id + '/settle', {
  method: 'POST', cookie: who.cookie, body: { outcome },
})

try {
  for (const name of [
    '001_commerce_foundation', '002_commerce_admin', '003_product_media_gallery',
    '004_live_carts', '005_customer_auth', '006_customer_recovery',
    '007_customer_profile', '008_sandbox_order_holds', '010_sandbox_order_expirations',
  ]) {
    await sql.unsafe(readFileSync('server/db/migrations/' + name + '.sql', 'utf8'))
  }
  const [category] = await sql`
    INSERT INTO commerce_categories (slug, name_fa)
    VALUES ('stage9-sandbox-gear', 'تست رزرو سفارش') RETURNING id
  `
  const [product] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, kind, status)
    VALUES (${category.id}, 'stage9-sandbox-headset', 'هدست تست', 'digital', 'active') RETURNING id
  `
  const [variant] = await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-STAGE9-001', 'Variant', 100000, 3) RETURNING id
  `
  const first = await newCustomer('sandbox-stage9-first@example.test', 'A'.repeat(43))
  const second = await newCustomer('sandbox-stage9-second@example.test', 'B'.repeat(43))
  const adminToken = 'M'.repeat(43)
  const [admin] = await sql`
    INSERT INTO commerce_admins (email, name, password_hash)
    VALUES ('expiry-ci@example.test', 'Expiry CI', 'not-used-for-login') RETURNING id
  `
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id, token_hash, expires_at)
    VALUES (${admin.id}, ${digest(adminToken)}, now() + interval '1 hour')
  `
  const adminCookie = 'dz_admin_session=' + adminToken
  for (const who of [first, second]) {
    await sql`
      INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
      VALUES (${who.cartId}, ${variant.id}, 2)
    `
  }
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: { ...process.env, DATABASE_URL: db, HOST: '127.0.0.1', PORT: '3169',
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
      NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED: 'true',
      DROPZONE_SANDBOX_ORDERS_ENABLED: 'true',
      DROPZONE_ADMIN_ORIGIN: base,
    },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 120; i++) {
    try { if ((await request('/api/v1/health/ready')).ok) { ready = true; break } }
    catch { /* booting */ }
    await sleep(150)
  }
  assert.ok(ready, 'Sandbox order Nitro server did not start')

  const snapshot = await (await request('/api/v1/cart', { cookie: first.cookie })).json()
  assert.equal(snapshot.data.can_checkout, false, 'Normal storefront must remain locked')
  assert.equal((await request('/api/v1/sandbox/orders', {
    method: 'POST', body: { idempotency_key: key('anonymous'), expected_subtotal_toman: '200000' },
  })).status, 401)
  assert.equal((await postOrder(first, 'bad-origin', '200000',
    { origin: 'https://outside.example' })).status, 403)
  assert.equal((await postOrder(first, 'bad-price', '199999')).status, 409)
  assert.equal((await postOrder(first, 'bad-number', '2.00')).status, 400)
  assert.equal((await postOrder(first, 'short')).status, 200)

  // Idempotent retries cannot allocate stock or create new orders.
  const a = await (await postOrder(first, 'short')).json()
  assert.equal(a.data.replayed, true)
  assert.equal(a.data.paymentVerified, false)
  assert.equal((await postOrder(first, 'short', '100000')).status, 409)
  assert.equal((await postOrder(first, 'new-key-with-empty-cart')).status, 409)
  const orderId = a.data.id
  const [reserved] = await sql`
    SELECT stock_on_hand, stock_reserved FROM commerce_product_variants WHERE id = ${variant.id}
  `
  assert.equal(reserved.stock_on_hand, 3)
  assert.equal(reserved.stock_reserved, 2)
  assert.equal((await postOrder(second, 'second-while-held')).status, 409)
  assert.equal((await settle(second, orderId, 'cancel')).status, 404)
  assert.equal((await settle(first, orderId, 'invalid')).status, 400)

  const cancelled = await (await settle(first, orderId, 'cancel')).json()
  assert.equal(cancelled.data.status, 'cancelled')
  assert.equal(cancelled.data.simulatedPayment, false)
  assert.equal((await (await settle(first, orderId, 'cancel')).json()).data.replayed, true)
  assert.equal((await settle(first, orderId, 'simulate_success')).status, 409)
  const [afterCancel] = await sql`
    SELECT stock_on_hand, stock_reserved FROM commerce_product_variants WHERE id = ${variant.id}
  `
  assert.equal(afterCancel.stock_on_hand, 3)
  assert.equal(afterCancel.stock_reserved, 0)

  const created = await postOrder(second, 'second-after-release')
  assert.equal(created.status, 200)
  const secondOrder = (await created.json()).data
  assert.equal(secondOrder.replayed, false)
  assert.equal(secondOrder.status, 'pending_payment')
  const confirmed = await (await settle(second, secondOrder.id, 'simulate_success')).json()
  assert.equal(confirmed.data.status, 'paid')
  assert.equal(confirmed.data.paymentVerified, false, 'No verified bank payment')
  assert.equal(confirmed.data.simulatedPayment, true)
  assert.equal((await (await settle(second, secondOrder.id, 'simulate_success')).json()).data.replayed, true)
  assert.equal((await settle(second, secondOrder.id, 'cancel')).status, 409)
  const [afterConfirm] = await sql`
    SELECT stock_on_hand, stock_reserved FROM commerce_product_variants WHERE id = ${variant.id}
  `
  assert.equal(afterConfirm.stock_on_hand, 1)
  assert.equal(afterConfirm.stock_reserved, 0)
  const [payments] = await sql`
    SELECT COUNT(*)::integer AS count FROM commerce_payments
    WHERE provider = 'sandbox_simulated' AND order_id = ${secondOrder.id}
  `
  assert.equal(payments.count, 1)

  // A forged guest/customer cookie can never read or settle another customer's order.
  const [orderCount] = await sql`
    SELECT COUNT(*)::integer AS count FROM commerce_orders
    WHERE customer_id IN (${first.id}, ${second.id})
  `
  assert.equal(orderCount.count, 2)
  const [line] = await sql`
    SELECT sku_snapshot, title_snapshot, unit_price_toman::text AS unit
    FROM commerce_order_items WHERE order_id = ${secondOrder.id}
  `
  assert.equal(line.sku_snapshot, 'DZ-STAGE9-001')
  assert.equal(line.unit, '100000')
  assert.match(line.title_snapshot, /هدست تست/)

  // True concurrent checkout: two different customers compete for just 2 units.
  // Exactly one succeeds, and the other sees 409 without overselling stock.
  const [racingVariant] = await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-STAGE9-RACE', 'Race stock', 100000, 2) RETURNING id
  `
  for (const who of [first, second]) {
    await sql`
      INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
      VALUES (${who.cartId}, ${racingVariant.id}, 2)
    `
  }
  const race = await Promise.all([
    postOrder(first, 'cross-customer-race-first'),
    postOrder(second, 'cross-customer-race-second'),
  ])
  assert.deepEqual(race.map(response => response.status).sort(), [200, 409])
  const winningIndex = race[0].status === 200 ? 0 : 1
  const winner = winningIndex === 0 ? first : second
  const loser = winningIndex === 0 ? second : first
  const winningOrder = (await race[winningIndex].json()).data
  const [racingHold] = await sql`
    SELECT stock_on_hand, stock_reserved FROM commerce_product_variants
    WHERE id = ${racingVariant.id}
  `
  assert.equal(racingHold.stock_on_hand, 2)
  assert.equal(racingHold.stock_reserved, 2)
  assert.equal((await settle(winner, winningOrder.id, 'cancel')).status, 200)

  // Concurrent retries by the same shopper and same key create only one order.
  const retryPair = await Promise.all([
    postOrder(loser, 'concurrent-identical-retry'),
    postOrder(loser, 'concurrent-identical-retry'),
  ])
  assert.deepEqual(retryPair.map(response => response.status), [200, 200])
  const replayResults = await Promise.all(retryPair.map(response => response.json()))
  assert.equal(replayResults[0].data.id, replayResults[1].data.id)
  assert.deepEqual(replayResults.map(x => x.data.replayed).sort(), [false, true])
  const [singleHold] = await sql`
    SELECT stock_reserved FROM commerce_product_variants WHERE id = ${racingVariant.id}
  `
  assert.equal(singleHold.stock_reserved, 2)
  assert.equal((await settle(loser, replayResults[0].data.id, 'cancel')).status, 200)
  const [releasedAfterRace] = await sql`
    SELECT stock_reserved FROM commerce_product_variants WHERE id = ${racingVariant.id}
  `
  assert.equal(releasedAfterRace.stock_reserved, 0)

  // Stage 11: expiration releases only timed-out pending reservations.
  const [expiryVariant] = await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-STAGE11-EXPIRE', 'Expiry control', 100000, 3) RETURNING id
  `
  await sql`
    INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
    VALUES (${first.cartId}, ${expiryVariant.id}, 1),
           (${second.cartId}, ${expiryVariant.id}, 1)
  `
  const expiredResponse = await postOrder(first, 'expiry-first', '100000')
  const activeResponse = await postOrder(second, 'expiry-second', '100000')
  assert.equal(expiredResponse.status, 200)
  assert.equal(activeResponse.status, 200)
  const expiredId = (await expiredResponse.json()).data.id
  const activeId = (await activeResponse.json()).data.id
  await sql`
    UPDATE commerce_orders SET created_at = now() - interval '31 minutes'
    WHERE id = ${expiredId}::uuid
  `
  assert.equal((await settle(first, expiredId, 'simulate_success')).status, 409,
    'Expired stock holds must never be captured by a late simulated payment')
  const getExpired = await (await request('/api/v1/sandbox/orders/' + expiredId, { cookie: first.cookie })).json()
  assert.equal(getExpired.data.reservation_expired, true)
  assert.ok(getExpired.data.reservation_expires_at)
  const getActive = await (await request('/api/v1/sandbox/orders/' + activeId, { cookie: second.cookie })).json()
  assert.equal(getActive.data.reservation_expired, false)
  const maintenance = '/api/v1/sandbox/maintenance/expire'
  const postCleanup = (body, opt = {}) => request(maintenance, {
    method: 'POST', body, cookie: adminCookie, ...opt,
  })
  assert.equal((await postCleanup({ limit: 5 }, { cookie: undefined })).status, 401)
  assert.equal((await postCleanup({ limit: 5 }, { origin: 'https://outside.example' })).status, 403)
  assert.equal((await postCleanup({ limit: 500 })).status, 400)
  assert.equal((await postCleanup({ limit: 5, cutoff: 'tomorrow' })).status, 400)
  const cleanedResponse = await postCleanup({ limit: 1 })
  const cleanedText = await cleanedResponse.text()
  assert.equal(cleanedResponse.status, 200, cleanedText)
  const cleaned = JSON.parse(cleanedText).data
  assert.equal(cleaned.expired_orders, 1)
  assert.equal(cleaned.released_units, 1)
  assert.equal(cleaned.released_lines, 1)
  const [afterExpiry] = await sql`
    SELECT stock_on_hand, stock_reserved
    FROM commerce_product_variants WHERE id = ${expiryVariant.id}
  `
  assert.equal(afterExpiry.stock_on_hand, 3, 'Expiry must not sell goods')
  assert.equal(afterExpiry.stock_reserved, 1, 'Only the remaining active hold must stay reserved')
  const [expiredOrder] = await sql`
    SELECT status FROM commerce_orders WHERE id = ${expiredId}::uuid
  `
  assert.equal(expiredOrder.status, 'cancelled')
  const [expirationAudit] = await sql`
    SELECT released_units, released_lines FROM commerce_sandbox_order_expirations
    WHERE order_id = ${expiredId}::uuid
  `
  assert.equal(expirationAudit.released_units, 1)
  const [hold] = await sql`
    SELECT state FROM commerce_sandbox_order_holds
    WHERE order_id = ${expiredId}::uuid
  `
  assert.equal(hold.state, 'released')
  const repeatResponse = await postCleanup({ limit: 5 })
  assert.equal(repeatResponse.status, 200)
  assert.equal((await repeatResponse.json()).data.expired_orders, 0, 'Repeated cleanup is idempotent')
  assert.equal((await settle(first, expiredId, 'simulate_success')).status, 409)
  assert.equal((await settle(second, activeId, 'cancel')).status, 200)
  const [allReleased] = await sql`
    SELECT stock_reserved FROM commerce_product_variants WHERE id = ${expiryVariant.id}
  `
  assert.equal(allReleased.stock_reserved, 0)
  const [auditCount] = await sql`
    SELECT COUNT(*)::integer AS total FROM commerce_sandbox_order_expirations
  `
  assert.equal(auditCount.total, 1)
  console.log('PASS stage11: 30-minute expiry, admin-only cleanup, rollback-safe stock release, audit and idempotency.')

  console.log('PASS stage9: guarded sandbox, locked checkout, idempotency, concurrent stock holds, cancellation, simulated success, ownership and snapshots.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
