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
  const adminToken = 'Z'.repeat(43)
  const [admin] = await sql`
    INSERT INTO commerce_admins (email, name, password_hash)
    VALUES ('stage10-shipping-admin@example.test','Shipping reviewer','test-only')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id, token_hash, expires_at)
    VALUES (${admin.id}, ${digest(adminToken)}, now() + interval '1 hour')
  `
  const adminCookie = 'dz_admin_session=' + adminToken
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
      DROPZONE_ADMIN_ORIGIN: base,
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

  // Manual carrier quote: admin establishes a versioned exact amount,
  // customer must acknowledge the exact quote before simulated settlement.
  const quotePath = '/api/v1/admin/sandbox/orders/' + created.id + '/shipping-quote'
  const customerAcceptPath = '/api/v1/sandbox/orders/' + created.id + '/shipping-quote/accept'
  const quoteBody = {
    carrier_name: 'Manual Test Carrier', source_reference: 'CI-SHIP-QUOTE-101',
    fee_toman: '15000',
  }
  assert.equal((await request(quotePath, { method: 'POST', body: quoteBody })).status, 401,
    'Shipping quote requires an admin session')
  assert.equal((await request(quotePath, { method: 'POST', cookie: adminCookie,
    origin: 'https://evil.test', body: quoteBody })).status, 403)
  assert.equal((await request(quotePath, { method: 'POST', cookie: adminCookie,
    body: { ...quoteBody, fee_toman: '-500' } })).status, 400)
  assert.equal((await request(quotePath, { method: 'POST', cookie: adminCookie,
    body: { ...quoteBody, fee_toman: '99999999' } })).status, 400)
  const quoteRes = await request(quotePath, { method: 'POST', cookie: adminCookie, body: quoteBody })
  assert.equal(quoteRes.status, 200, await quoteRes.clone().text())
  const quote = (await quoteRes.json()).data
  assert.equal(quote.status, 'offered')
  assert.equal(quote.fee_toman, '15000')
  const offered = (await (await getOrder(customer, created.id)).json()).data
  assert.equal(offered.shipping_quote.fee_toman, '15000')
  assert.equal(offered.shipping_quote_pending, true)
  assert.equal((await settle(customer, created.id, 'simulate_success')).status, 409)
  assert.equal((await request(customerAcceptPath, {
    method: 'POST', cookie: other.cookie, body: {
      quote_id: quote.id, expected_fee_toman: '15000',
    },
  })).status, 404, 'Other customer cannot accept shipping')
  assert.equal((await request(customerAcceptPath, { method: 'POST', cookie: customer.cookie,
    origin: 'https://evil.test', body: { quote_id: quote.id, expected_fee_toman: '15000' },
  })).status, 403)
  const replacementRes = await request(quotePath, {
    method: 'POST', cookie: adminCookie,
    body: { ...quoteBody, source_reference: 'CI-SHIP-QUOTE-102', fee_toman: '21000' },
  })
  assert.equal(replacementRes.status, 200, await replacementRes.clone().text())
  const replacement = (await replacementRes.json()).data
  assert.equal(replacement.version, quote.version + 1)
  assert.equal((await request(customerAcceptPath, { method: 'POST',
    cookie: customer.cookie, body: {
      quote_id: quote.id, expected_fee_toman: '15000',
    },
  })).status, 409, 'A superseded shipping price must not be accepted')
  assert.equal((await request(customerAcceptPath, { method: 'POST',
    cookie: customer.cookie, body: {
      quote_id: replacement.id, expected_fee_toman: '15000',
    },
  })).status, 409, 'Client must agree to exact new price')
  const acceptedRes = await request(customerAcceptPath, { method: 'POST',
    cookie: customer.cookie, body: {
      quote_id: replacement.id, expected_fee_toman: '21000',
    },
  })
  assert.equal(acceptedRes.status, 200, await acceptedRes.clone().text())
  const accepted = (await acceptedRes.json()).data
  assert.equal(accepted.total_toman, '271000')
  const afterQuote = (await (await getOrder(customer, created.id)).json()).data
  assert.equal(afterQuote.shipping_quote_pending, false)
  assert.equal(afterQuote.shipping_quote.status, 'accepted')
  assert.equal(afterQuote.shipping_toman, '21000')
  assert.equal(afterQuote.total_toman, '271000')
  assert.equal((await request(customerAcceptPath, { method: 'POST',
    cookie: customer.cookie, body: {
      quote_id: replacement.id, expected_fee_toman: '21000',
    },
  })).status, 409, 'Accepting an already accepted quote must not double charge')
  assert.equal((await request(quotePath, { method: 'POST',
    cookie: adminCookie, body: quoteBody,
  })).status, 409, 'Admin cannot replace an already accepted quote')


  assert.equal((await settle(customer, created.id, 'cancel')).status, 200)
  const cancelled = (await (await getOrder(customer, created.id)).json()).data
  assert.equal(cancelled.status, 'cancelled')
  const [released] = await sql`
    SELECT stock_on_hand, stock_reserved FROM commerce_product_variants WHERE id = ${physicalVariant.id}
  `
  assert.equal(released.stock_on_hand, 4)
  assert.equal(released.stock_reserved, 0)

  // Full physical sandbox lifecycle: quote, explicit acceptance and simulated
  // settlement. No real payment is verified or sent to a bank.
  await sql`
    INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
    VALUES (${other.cartId}, ${physicalVariant.id}, 1)
  `
  const physicalPaidResponse = await postOrder(other, {
    idempotency_key: 'stage10-physical-quoted-simulation',
    expected_subtotal_toman: '125000', shipping_address: address,
  })
  assert.equal(physicalPaidResponse.status, 200, await physicalPaidResponse.clone().text())
  const physicalPaid = (await physicalPaidResponse.json()).data
  const paidQuotePath = '/api/v1/admin/sandbox/orders/' + physicalPaid.id + '/shipping-quote'
  const paidOfferResponse = await request(paidQuotePath, {
    method: 'POST', cookie: adminCookie,
    body: { carrier_name: 'Manual CI Carrier', source_reference: 'CI-PHYSICAL-PAID', fee_toman: '9000' },
  })
  assert.equal(paidOfferResponse.status, 200, await paidOfferResponse.clone().text())
  const paidOffer = (await paidOfferResponse.json()).data
  const paidAcceptance = await request('/api/v1/sandbox/orders/' + physicalPaid.id + '/shipping-quote/accept', {
    method: 'POST', cookie: other.cookie, body: {
      quote_id: paidOffer.id, expected_fee_toman: '9000',
    },
  })
  assert.equal(paidAcceptance.status, 200)
  const simulated = await settle(other, physicalPaid.id, 'simulate_success')
  assert.equal(simulated.status, 200, await simulated.clone().text())
  assert.equal((await simulated.json()).data.paymentVerified, false)
  const [paidRecord] = await sql`
    SELECT total_toman::text AS total, shipping_toman::text AS shipping
    FROM commerce_orders WHERE id=${physicalPaid.id}
  `
  assert.equal(paidRecord.total, '134000')
  assert.equal(paidRecord.shipping, '9000')
  const [stockAfterPaid] = await sql`
    SELECT stock_on_hand, stock_reserved
    FROM commerce_product_variants WHERE id=${physicalVariant.id}
  `
  assert.equal(stockAfterPaid.stock_on_hand, 3)
  assert.equal(stockAfterPaid.stock_reserved, 0)

  // TTL is enforced: an expired hold cannot be accepted or settled;
  // an explicit admin sandbox sweep atomically cancels and releases it.
  await sql`
    INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
    VALUES (${other.cartId}, ${physicalVariant.id}, 2)
  `
  const expiryResponse = await postOrder(other, {
    idempotency_key: 'stage10-expiry-simulation',
    expected_subtotal_toman: '250000', shipping_address: address,
  })
  assert.equal(expiryResponse.status, 200)
  const expiryOrder = (await expiryResponse.json()).data
  const expireQuoteRes = await request('/api/v1/admin/sandbox/orders/' + expiryOrder.id + '/shipping-quote', {
    method: 'POST', cookie: adminCookie, body: {
      carrier_name: 'Manual CI Carrier', source_reference: 'CI-EXPIRING-HOLD', fee_toman: '5000',
    },
  })
  assert.equal(expireQuoteRes.status, 200)
  const expireQuote = (await expireQuoteRes.json()).data
  await sql`
    UPDATE commerce_sandbox_order_holds
    SET expires_at=now()-interval '1 minute' WHERE order_id=${expiryOrder.id}
  `
  const expiredAcceptance = await request('/api/v1/sandbox/orders/' + expiryOrder.id + '/shipping-quote/accept', {
    method: 'POST', cookie: other.cookie, body: {
      quote_id: expireQuote.id, expected_fee_toman: '5000',
    },
  })
  assert.equal(expiredAcceptance.status, 409)
  assert.equal((await settle(other, expiryOrder.id, 'simulate_success')).status, 409)
  assert.equal((await request('/api/v1/admin/sandbox/orders/sweep-expired', {
    method: 'POST',
  })).status, 401, 'Sweeping expired orders is admin-only')
  const sweep = await request('/api/v1/admin/sandbox/orders/sweep-expired', {
    method: 'POST', cookie: adminCookie,
  })
  assert.equal(sweep.status, 200, await sweep.clone().text())
  assert.ok((await sweep.json()).data.expired_orders >= 1)
  assert.equal((await (await getOrder(other, expiryOrder.id)).json()).data.status, 'cancelled')
  const [expiredStock] = await sql`
    SELECT stock_on_hand,stock_reserved FROM commerce_product_variants
    WHERE id=${physicalVariant.id}
  `
  assert.equal(expiredStock.stock_on_hand, 3)
  assert.equal(expiredStock.stock_reserved, 0)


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

  console.log('PASS stage10: sandbox order safety, quoted shipping acceptance, stale quote guards, TTL sweep and simulated-only settlement.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
