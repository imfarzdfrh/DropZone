// Stage 10: sandbox checkout address persistence and confirmation.
// Runs only against the disposable /dropzone_ci database.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'

const db = process.env.DROPZONE_TEST_DATABASE_URL
if (!db || new URL(db).pathname !== '/dropzone_ci')
  throw new Error('Sandbox checkout tests require disposable /dropzone_ci')
const sql = postgres(db, { max: 1, prepare: false, connect_timeout: 5 })
const base = 'http://127.0.0.1:3170'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const digest = value => createHash('sha256').update(value).digest('hex')
let server
const request = (path, { method = 'GET', cookie, body, origin = base } = {}) =>
  fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method === 'POST' ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
    },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  })

async function newCustomer(email, token) {
  const [user] = await sql`
    INSERT INTO commerce_customers (email, full_name)
    VALUES (${email}, 'Stage 10 Checkout Tester') RETURNING id
  `
  await sql`
    INSERT INTO commerce_customer_credentials (customer_id, password_hash)
    VALUES (${user.id}, 'not-used-by-this-test')
  `
  await sql`
    INSERT INTO commerce_customer_sessions (customer_id, token_hash, expires_at)
    VALUES (${user.id}, ${digest(token)}, now() + interval '1 hour')
  `
  const [cart] = await sql`
    INSERT INTO commerce_cart_sessions (customer_id, token_hash, expires_at)
    VALUES (${user.id}, ${digest(token.replace(/A/g, 'G'))}, now() + interval '1 day')
    RETURNING id
  `
  return { id: user.id, cookie: 'dz_customer_session=' + token, cartId: cart.id }
}

const address = {
  recipient_name: 'آزمایش گیرنده',
  phone: '۰۹۱۲ ۳۴۵ ۶۷۸۹',
  province: 'تهران',
  city: 'تهران',
  address: 'خیابان نمونه، کوچه تست، پلاک ۱۲',
  postal_code: '۱۲۳۴۵۶۷۸۹۰',
  delivery_note: 'تماس قبل از تحویل',
}
const postOrder = (who, body) => request('/api/v1/sandbox/orders', {
  method: 'POST', cookie: who.cookie, body,
})
const getOrder = (who, id) => request('/api/v1/sandbox/orders/' + id, { cookie: who?.cookie })
const settle = (who, id, outcome) => request('/api/v1/sandbox/orders/' + id + '/settle', {
  method: 'POST', cookie: who.cookie, body: { outcome },
})

try {
  for (const name of [
    '001_commerce_foundation', '002_commerce_admin', '003_product_media_gallery',
    '004_live_carts', '005_customer_auth', '006_customer_recovery',
    '007_customer_profile', '008_sandbox_order_holds',
    '010_sandbox_shipping_quotes',
  ]) {
    await sql.unsafe(readFileSync('server/db/migrations/' + name + '.sql', 'utf8'))
  }

  const [category] = await sql`
    INSERT INTO commerce_categories (slug, name_fa)
    VALUES ('stage10-sandbox-checkout', 'تست تسویه آزمایشی') RETURNING id
  `
  const [physical] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, kind, status)
    VALUES (${category.id}, 'stage10-physical-item', 'محصول فیزیکی تست', 'physical', 'active')
    RETURNING id
  `
  const [physicalVariant] = await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${physical.id}, 'DZ-STAGE10-PHYSICAL', 'نسخه استاندارد', 125000, 4)
    RETURNING id
  `
  const customer = await newCustomer('stage10-checkout@example.test', 'C'.repeat(43))
  const other = await newCustomer('stage10-other@example.test', 'D'.repeat(43))
  await sql`
    INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
    VALUES (${customer.cartId}, ${physicalVariant.id}, 2)
  `

  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env,
      DATABASE_URL: db,
      HOST: '127.0.0.1',
      PORT: '3170',
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
      NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED: 'true',
      DROPZONE_SANDBOX_ORDERS_ENABLED: 'true',
    },
    stdio: 'inherit',
  })
  let ready = false
  for (let i = 0; i < 120; i++) {
    try {
      if ((await request('/api/v1/health/ready')).ok) { ready = true; break }
    } catch { /* server is starting */ }
    await sleep(150)
  }
  assert.ok(ready, 'Sandbox checkout Nitro server did not start')

  const missingAddress = await postOrder(customer, {
    idempotency_key: 'stage10-missing-address',
    expected_subtotal_toman: '250000',
  })
  assert.equal(missingAddress.status, 400, 'Physical products require a delivery address')

  const invalidAddress = await postOrder(customer, {
    idempotency_key: 'stage10-invalid-address',
    expected_subtotal_toman: '250000',
    shipping_address: { ...address, phone: 'not-a-phone' },
  })
  assert.equal(invalidAddress.status, 400, 'Invalid delivery details are rejected')

  const createdResponse = await postOrder(customer, {
    idempotency_key: 'stage10-physical-order',
    expected_subtotal_toman: '250000',
    shipping_address: address,
  })
  const createdText = await createdResponse.text()
  assert.equal(createdResponse.status, 200, createdText)
  const created = JSON.parse(createdText).data
  assert.equal(created.status, 'pending_payment')
  assert.equal(created.shipping_quote_pending, true)
  assert.equal(created.paymentVerified, false)
  assert.equal((await settle(customer, created.id, 'simulate_success')).status, 409,
    'Physical sandbox orders cannot simulate payment before a shipping quote')

  const detailResponse = await getOrder(customer, created.id)
  assert.equal(detailResponse.status, 200)
  const detail = (await detailResponse.json()).data
  assert.equal(detail.order_number, created.order_number)
  assert.equal(detail.shipping_address.recipient_name, address.recipient_name)
  assert.equal(detail.shipping_address.phone, '09123456789')
  assert.equal(detail.shipping_address.postal_code, '1234567890')
  assert.equal(detail.shipping_quote_pending, true)
  assert.equal(detail.payment_verified, false)
  assert.equal(detail.items.length, 1)
  assert.equal(detail.items[0].quantity, 2)

  assert.equal((await getOrder(other, created.id)).status, 404, 'Another customer cannot read the order')
  assert.equal((await getOrder(null, created.id)).status, 401, 'Anonymous users cannot read the order')

  const changedAddressReplay = await postOrder(customer, {
    idempotency_key: 'stage10-physical-order',
    expected_subtotal_toman: '250000',
    shipping_address: { ...address, city: 'کرج' },
  })
  assert.equal(changedAddressReplay.status, 409, 'Idempotency replay cannot silently change delivery details')

  assert.equal((await settle(customer, created.id, 'cancel')).status, 200)
  const cancelled = (await (await getOrder(customer, created.id)).json()).data
  assert.equal(cancelled.status, 'cancelled')
  const [released] = await sql`
    SELECT stock_on_hand, stock_reserved FROM commerce_product_variants WHERE id = ${physicalVariant.id}
  `
  assert.equal(released.stock_on_hand, 4)
  assert.equal(released.stock_reserved, 0)

  const [digital] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, kind, status)
    VALUES (${category.id}, 'stage10-digital-item', 'محصول دیجیتال تست', 'digital', 'active')
    RETURNING id
  `
  const [digitalVariant] = await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${digital.id}, 'DZ-STAGE10-DIGITAL', 'کد دیجیتال', 50000, 5)
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
    VALUES (${customer.cartId}, ${digitalVariant.id}, 1)
  `
  const digitalResponse = await postOrder(customer, {
    idempotency_key: 'stage10-digital-order',
    expected_subtotal_toman: '50000',
    shipping_address: null,
  })
  assert.equal(digitalResponse.status, 200)
  const digitalOrder = (await digitalResponse.json()).data
  assert.equal(digitalOrder.shipping_quote_pending, false)
  const digitalDetail = (await (await getOrder(customer, digitalOrder.id)).json()).data
  assert.equal(digitalDetail.shipping_address, null)
  assert.equal(digitalDetail.shipping_quote_pending, false)
  assert.equal((await settle(customer, digitalOrder.id, 'cancel')).status, 200)

  console.log('PASS stage10: sandbox checkout address validation, physical/digital delivery rules, address snapshots, owner-only confirmation, idempotency and cancellation.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
