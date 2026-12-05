// Disposable-only real customer auth integration. No payment or production DB.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'
import { createHash } from 'node:crypto'

const db = process.env.DROPZONE_TEST_DATABASE_URL
if (!db || new URL(db).pathname !== '/dropzone_ci') throw new Error('Only /dropzone_ci is allowed')
const sql = postgres(db, { max: 1, prepare: false, connect_timeout: 5 })
const port = 3145
const base = 'http://127.0.0.1:' + port
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let server
function request(path, { method = 'GET', cookie = '', body = null, origin = base } = {}) {
  return fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method === 'GET' ? {} : { Origin: origin, 'Content-Type': 'application/json' }),
    },
    ...(method === 'GET' ? {} : { body: JSON.stringify(body || {}) }),
  })
}
function cookieOf(response, name) {
  const all = response.headers.get('set-cookie') || ''
  const match = all.match(new RegExp(name + '=[A-Za-z0-9_-]{43}'))
  assert.ok(match, 'Missing secure cookie ' + name)
  return match[0]
}
try {
  await sql.unsafe(readFileSync('server/db/migrations/001_commerce_foundation.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/004_live_carts.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/005_customer_auth.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/005_customer_auth.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/006_customer_recovery.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/006_customer_recovery.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/007_customer_profile.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/007_customer_profile.sql', 'utf8'))
  const [cat] = await sql`
    INSERT INTO commerce_categories (slug,name_fa) VALUES ('auth-ci-cat','تست حساب') RETURNING id
  `
  const [prod] = await sql`
    INSERT INTO commerce_products (category_id,slug,title_fa,kind,status)
      VALUES (${cat.id},'auth-ci-product','تست حساب','physical','active') RETURNING id
  `
  const [variant] = await sql`
    INSERT INTO commerce_product_variants (product_id,sku,title,price_toman,stock_on_hand)
    VALUES (${prod.id},'DZ-AUTH-CI-01','Unit',10000,20) RETURNING id
  `
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: { ...process.env, DATABASE_URL: db, HOST: '127.0.0.1', PORT: String(port),
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true', NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED: 'true' },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 120; i++) {
    try { if ((await request('/api/v1/health/ready')).ok) { ready = true; break } } catch { /* Waiting for server startup */ }
    await sleep(150)
  }
  assert.ok(ready, 'Customer test server failed to start')

  const path = '/api/v1/customer/auth'
  assert.equal((await request(path + '/session')).status, 401)
  assert.equal((await request(path + '/signup', { method: 'POST', origin: 'https://evil.example',
    body: { name: 'Example One', email: 'auth-ci-one@example.test', password: 'A strong password 123' } })).status, 403)
  assert.equal((await request(path + '/signup', { method: 'POST',
    body: { name: 'Example One', email: 'auth-ci-one@example.test', password: 'short' } })).status, 400)
  const anon = await request('/api/v1/cart/items', { method: 'POST',
    body: { variant_id: variant.id, quantity: 2 } })
  assert.equal(anon.status, 200)
  const guest = cookieOf(anon, 'dz_commerce_cart')
  assert.equal((await (await request('/api/v1/cart', { cookie: guest })).json()).data.count, 2)

  const signup = await request(path + '/signup', { method: 'POST', cookie: guest,
    body: { name: 'Example One', email: 'auth-ci-one@example.test', password: 'A strong password 123' } })
  assert.equal(signup.status, 200)
  const auth1 = cookieOf(signup, 'dz_customer_session')
  assert.match(signup.headers.get('set-cookie'), /httponly/i)
  assert.match(signup.headers.get('set-cookie'), /samesite=strict/i)
  const identity = (await (await request(path + '/session', { cookie: auth1 })).json()).data
  assert.equal(identity.email, 'auth-ci-one@example.test')
  assert.equal(identity.email_verified, false)
  assert.equal(identity.full_name, 'Example One')
  const cart1 = (await (await request('/api/v1/cart', { cookie: auth1 })).json()).data
  assert.equal(cart1.count, 2, 'Guest cart must transfer to account')
  assert.equal(cart1.can_checkout, false)
  assert.equal((await (await request('/api/v1/cart', { cookie: guest })).json()).data.count, 0,
    'Guest cookie alone cannot access an owned cart')

  const profilePath = '/api/v1/customer/profile'
  assert.equal((await request(profilePath, { method: 'PATCH',
    body: { full_name: 'Unknown', phone: '', bio: '' } })).status, 401,
    'Profile edits must require an authenticated customer')
  assert.equal((await request(profilePath, { method: 'PATCH', cookie: auth1,
    origin: 'https://evil.example', body: { full_name: 'Hacker', phone: '', bio: '' } })).status, 403)
  assert.equal((await request(profilePath, { method: 'PATCH', cookie: auth1,
    body: { full_name: 'X', phone: '', bio: '' } })).status, 400)
  assert.equal((await request(profilePath, { method: 'PATCH', cookie: auth1,
    body: { full_name: 'Changed', phone: '', bio: '', email: 'attacker@example.test' } })).status, 400,
    'Email ownership cannot be changed through the profile endpoint')
  const profileSaved = await request(profilePath, { method: 'PATCH', cookie: auth1,
    body: { full_name: 'Updated Example', phone: '+989121234567', bio: 'CS2 player' } })
  assert.equal(profileSaved.status, 200)
  const updatedProfile = (await profileSaved.json()).data
  assert.equal(updatedProfile.full_name, 'Updated Example')
  assert.equal(updatedProfile.phone, '+989121234567')
  assert.equal(updatedProfile.bio, 'CS2 player')
  assert.equal(updatedProfile.email, 'auth-ci-one@example.test')
  const identityReloaded = (await (await request(path + '/session', { cookie: auth1 })).json()).data
  assert.equal(identityReloaded.full_name, 'Updated Example')
  assert.equal(identityReloaded.bio, 'CS2 player')

  const invalid = await request(path + '/login', { method: 'POST',
    body: { email: 'auth-ci-one@example.test', password: 'invalid-password' } })
  assert.equal(invalid.status, 401)
  assert.equal((await request(path + '/logout', { method: 'POST', origin: 'https://evil.example',
    cookie: auth1 })).status, 403)
  const logout = await request(path + '/logout', { method: 'POST', cookie: auth1 })
  assert.equal(logout.status, 200)
  assert.equal((await request(path + '/session', { cookie: auth1 })).status, 401)
  assert.equal((await (await request('/api/v1/cart', { cookie: auth1 })).json()).data.count, 0)

  const newGuest = await request('/api/v1/cart/items', { method: 'POST',
    body: { variant_id: variant.id, quantity: 1 } })
  const secondGuestCookie = cookieOf(newGuest, 'dz_commerce_cart')
  const login = await request(path + '/login', { method: 'POST', cookie: secondGuestCookie,
    body: { email: 'auth-ci-one@example.test', password: 'A strong password 123' } })
  assert.equal(login.status, 200)
  const auth2 = cookieOf(login, 'dz_customer_session')
  const profileAfterLogin = (await login.json()).data
  assert.equal(profileAfterLogin.phone, '+989121234567', 'Profile must persist after sign out and login')
  assert.equal(profileAfterLogin.bio, 'CS2 player')
  assert.equal((await (await request('/api/v1/cart', { cookie: auth2 })).json()).data.count, 3,
    'New guest cart items should merge into existing account cart')
  assert.equal((await (await request('/api/v1/cart', { cookie: secondGuestCookie })).json()).data.count, 0)

  const signup2 = await request(path + '/signup', { method: 'POST',
    body: { name: 'Example Two', email: 'auth-ci-two@example.test', password: 'Another strong password 456' } })
  assert.equal(signup2.status, 200)
  const authOther = cookieOf(signup2, 'dz_customer_session')
  assert.equal((await request(profilePath, { method: 'PATCH', cookie: authOther,
    body: { full_name: 'Other User', phone: '+989121234567', bio: 'duplicate' } })).status, 409,
    'Phone number must not be assigned to two customers')
  const otherProfile = await request(profilePath, { method: 'PATCH', cookie: authOther,
    body: { full_name: 'Example Two Updated', phone: '', bio: 'Other player' } })
  assert.equal(otherProfile.status, 200)
  assert.equal((await (await request(path + '/session', { cookie: auth2 })).json()).data.full_name,
    'Updated Example', 'Other accounts must not mutate this customer')
  assert.equal((await (await request('/api/v1/cart', { cookie: authOther })).json()).data.count, 0,
    'Separate accounts must not see each others carts')
  assert.equal((await request(path + '/signup', { method: 'POST',
    body: { name: 'Duplicate', email: 'auth-ci-one@example.test', password: 'Another strong password 456' } })).status, 409)

  // Orders below are seeded ONLY into /dropzone_ci. No checkout or payment calls.
  const ordersUrl = '/api/v1/customer/orders'
  assert.equal((await request(ordersUrl)).status, 401)
  assert.equal((await request(ordersUrl + '?page=0', { cookie: auth2 })).status, 400)
  assert.equal((await request(ordersUrl + '?page=99999', { cookie: auth2 })).status, 400)
  const initialHistory = await request(ordersUrl, { cookie: auth2 })
  assert.equal(initialHistory.status, 200)
  assert.match(initialHistory.headers.get('cache-control') || '', /no-store/)
  assert.equal((await initialHistory.json()).summary.total, 0)

  const [ownerOne] = await sql`SELECT id FROM commerce_customers WHERE email = 'auth-ci-one@example.test'`
  const [ownerTwo] = await sql`SELECT id FROM commerce_customers WHERE email = 'auth-ci-two@example.test'`
  const [firstOrder] = await sql`
    INSERT INTO commerce_orders (customer_id,status,subtotal_toman,total_toman)
    VALUES (${ownerOne.id},'paid',17000,17000) RETURNING id
  `
  await sql`
    INSERT INTO commerce_order_items
      (order_id,variant_id,sku_snapshot,title_snapshot,quantity,unit_price_toman,line_total_toman)
    VALUES (${firstOrder.id},${variant.id},'DZ-ORDER-CI-01','Purchase snapshot',2,8500,17000)
  `
  await sql`
    INSERT INTO commerce_orders (customer_id,status,subtotal_toman,total_toman)
    VALUES (${ownerOne.id},'pending_payment',10000,10000)
  `
  await sql`
    INSERT INTO commerce_orders (customer_id,status,subtotal_toman,total_toman)
    VALUES (${ownerTwo.id},'delivered',9000,9000)
  `
  const personal = await request(ordersUrl, { cookie: auth2 })
  assert.equal(personal.status, 200)
  const history = await personal.json()
  assert.equal(history.currency, 'IRT')
  assert.equal(history.amountUnit, 'toman')
  assert.equal(history.checkoutEnabled, false)
  assert.equal(history.summary.total, 2)
  assert.equal(history.summary.in_progress, 2)
  assert.equal(history.summary.completed, 0)
  assert.equal(history.pagination.totalPages, 1)
  assert.equal(history.data.length, 2)
  const paidOrder = history.data.find(order => order.status === 'paid')
  assert.equal(paidOrder.total_toman, '17000')
  assert.equal(paidOrder.items[0].title, 'Purchase snapshot')
  assert.equal(paidOrder.items[0].line_total_toman, '17000')
  assert.ok(history.data.some(order => order.status === 'pending_payment'),
    'Unconfirmed payment must not be represented as delivered')
  assert.equal((await (await request(ordersUrl + '?page=2', { cookie: auth2 })).json()).data.length, 0)
  const otherHistory = (await (await request(ordersUrl, { cookie: authOther })).json())
  assert.equal(otherHistory.summary.total, 1)
  assert.equal(otherHistory.summary.completed, 1)
  assert.equal(otherHistory.data[0].total_toman, '9000')
  assert.ok(!otherHistory.data.some(order => order.id === paidOrder.id),
    "One customer's session cannot read another customer's order")

  // Without verified email transport, do not pretend email was sent.
  assert.equal((await request(path + '/verify/request', { method: 'POST', cookie: auth2 })).status, 503)
  assert.equal((await request(path + '/reset/request', { method: 'POST',
    body: { email: 'auth-ci-one@example.test' } })).status, 503)
  // Issue controlled one-time tokens directly in disposable DB to test consumption
  // without making live network/email-provider calls.
  const userRow = await sql`SELECT id FROM commerce_customers WHERE email = 'auth-ci-one@example.test'`
  const userId = String(userRow[0].id)
  const verifyRaw = 'V'.repeat(43)
  const verifyHash = createHash('sha256').update(verifyRaw).digest('hex')
  await sql`INSERT INTO commerce_customer_action_tokens
    (customer_id,purpose,token_hash,expires_at)
    VALUES (${userId}::uuid,'verify',${verifyHash},now() + interval '1 hour')`
  assert.equal((await request(path + '/verify/complete', {
    method: 'POST', origin: 'https://evil.example', body: { token: verifyRaw },
  })).status, 403)
  assert.equal((await request(path + '/verify/complete', {
    method: 'POST', body: { token: verifyRaw },
  })).status, 200)
  assert.equal((await request(path + '/verify/complete', {
    method: 'POST', body: { token: verifyRaw },
  })).status, 400, 'Verification links must be single-use')
  assert.equal((await (await request(path + '/session', { cookie: auth2 })).json()).data.email_verified, true)
  const resetRaw = 'R'.repeat(43)
  const resetHash = createHash('sha256').update(resetRaw).digest('hex')
  await sql`INSERT INTO commerce_customer_action_tokens
    (customer_id,purpose,token_hash,expires_at)
    VALUES (${userId}::uuid,'reset',${resetHash},now() + interval '10 minutes')`
  assert.equal((await request(path + '/reset/complete', {
    method: 'POST', body: { token: 'X'.repeat(43), password: 'New strong password 789' },
  })).status, 400)
  // Race the old password against reset: any session issued before reset
  // commits must be revoked, and old credentials cannot issue one afterward.
  const [resetResponse, racingLogin] = await Promise.all([
    request(path + '/reset/complete', {
      method: 'POST', body: { token: resetRaw, password: 'New strong password 789' },
    }),
    request(path + '/login', {
      method: 'POST', body: { email: 'auth-ci-one@example.test', password: 'A strong password 123' },
    }),
  ])
  assert.equal(resetResponse.status, 200)
  assert.ok([200, 401].includes(racingLogin.status), 'Concurrent login must resolve without server errors')
  if (racingLogin.status === 200) {
    const racingCookie = cookieOf(racingLogin, 'dz_customer_session')
    assert.equal((await request(path + '/session', { cookie: racingCookie })).status, 401,
      'A session created by racing old credentials must not survive reset')
  }
  assert.equal((await request(path + '/session', { cookie: auth2 })).status, 401,
    'Reset must revoke all customer sessions')
  assert.equal((await request(path + '/reset/complete', {
    method: 'POST', body: { token: resetRaw, password: 'Another password 456' },
  })).status, 400, 'Reset links must be single-use')
  assert.equal((await request(path + '/login', { method: 'POST',
    body: { email: 'auth-ci-one@example.test', password: 'A strong password 123' },
  })).status, 401, 'Old password must stop working')
  const afterReset = await request(path + '/login', { method: 'POST',
    body: { email: 'auth-ci-one@example.test', password: 'New strong password 789' },
  })
  assert.equal(afterReset.status, 200, 'New password must authenticate')
  const afterResetCookie = cookieOf(afterReset, 'dz_customer_session')
  assert.equal((await (await request('/api/v1/cart', { cookie: afterResetCookie })).json()).data.count, 3,
    'Password recovery should preserve the account-owned cart')

  const [customer] = await sql`SELECT COUNT(*)::integer AS count FROM commerce_customers
    WHERE email IN ('auth-ci-one@example.test','auth-ci-two@example.test')`
  assert.equal(Number(customer.count), 2)
  console.log('PASS: customer auth, profile persistence, owned read-only order history, isolation, and no checkout.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
