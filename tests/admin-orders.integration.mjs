// Stage 8 — real Nitro API + disposable PostgreSQL, with no checkout/payment writes.
import assert from 'node:assert/strict'
import { createHash, scryptSync } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'

const db = process.env.DROPZONE_TEST_DATABASE_URL
if (!db || new URL(db).pathname !== '/dropzone_ci')
  throw new Error('Refusing to run order admin tests outside disposable /dropzone_ci')
const sql = postgres(db, { max: 1, prepare: false, connect_timeout: 5 })
const base = 'http://127.0.0.1:3160'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let server
const request = (path, cookie = '') => fetch(base + path, { headers: cookie ? { Cookie: cookie } : {} })
try {
  for (const name of ['001_commerce_foundation', '002_commerce_admin']) {
    await sql.unsafe(readFileSync('server/db/migrations/' + name + '.sql', 'utf8'))
  }
  const email = 'admin-orders-stage8-user@example.test'
  const [customer] = await sql`
    INSERT INTO commerce_customers (email, full_name, phone)
    VALUES (${email}, 'Order UAT Customer', '+989123455000') RETURNING id
  `
  const [other] = await sql`
    INSERT INTO commerce_customers (email, full_name)
    VALUES ('admin-orders-stage8-other@example.test', 'Second Customer') RETURNING id
  `
  const [category] = await sql`
    INSERT INTO commerce_categories (slug, name_fa) VALUES ('orders-stage8-gear','تست سفارش') RETURNING id
  `
  const [product] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, kind, status)
    VALUES (${category.id}, 'orders-stage8-headset', 'هدست سفارش', 'physical','active') RETURNING id
  `
  const [variant] = await sql`
    INSERT INTO commerce_product_variants (product_id,sku,title,price_toman,stock_on_hand)
    VALUES (${product.id}, 'DZ-ORDER-8-001', 'Standard', 120000, 20) RETURNING id
  `
  const ids = []
  for (let i = 0; i < 17; i++) {
    const status = i === 0 ? 'pending_payment' : i === 1 ? 'delivered' : 'paid'
    const [row] = await sql`
      INSERT INTO commerce_orders (customer_id, status, subtotal_toman, total_toman, shipping_address)
      VALUES (${customer.id},${status},240000,240000,${sql.json({ secret: 'not-for-admin-view' })})
      RETURNING id, order_number
    `
    ids.push(row)
    await sql`
      INSERT INTO commerce_order_items
        (order_id, variant_id, sku_snapshot, title_snapshot, quantity, unit_price_toman, line_total_toman)
      VALUES (${row.id},${variant.id},'DZ-ORDER-8-001','Recorded snapshot',2,120000,240000)
    `
  }
  await sql`
    INSERT INTO commerce_orders (customer_id,status,subtotal_toman,total_toman)
    VALUES (${other.id},'cancelled',99000,99000)
  `
  const [admin] = await sql`
    INSERT INTO commerce_admins (email, name, password_hash)
    VALUES ('orders-stage8-admin@example.test', 'Order test admin', 'unused')
    RETURNING id
  `
  const raw = 'Q'.repeat(43)
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id, token_hash, expires_at)
    VALUES (${admin.id}, ${createHash('sha256').update(raw).digest('hex')}, now() + interval '1 hour')
  `
  const cookie = 'dz_admin_session=' + raw
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: { ...process.env, DATABASE_URL: db, HOST: '127.0.0.1', PORT: '3160', DROPZONE_ADMIN_ORIGIN: base },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 120; i++) {
    try { if ((await request('/api/v1/health/ready')).ok) { ready = true; break } }
    catch { /* server starting */ }
    await sleep(150)
  }
  assert.ok(ready, 'Stage8 test server failed to start')

  const listPath = '/api/v1/admin/orders'
  const detail = listPath + '/' + ids[0].id
  assert.equal((await request(listPath)).status, 401)
  assert.equal((await request(detail)).status, 401)
  assert.equal((await request(listPath, 'dz_customer_session=' + raw)).status, 401)
  assert.equal((await request(listPath + '?page=0', cookie)).status, 400)
  assert.equal((await request(listPath + '?page=10000', cookie)).status, 400)
  assert.equal((await request(listPath + '?status=unverified', cookie)).status, 400)
  assert.equal((await request(listPath + '?q=' + 'x'.repeat(101), cookie)).status, 400)
  assert.equal((await request(listPath + '/bad-id', cookie)).status, 400)
  assert.equal((await request(listPath + '/00000000-0000-4000-8000-000000000000', cookie)).status, 404)

  const filteredPath = listPath + '?q=' + encodeURIComponent(email)
  const firstResponse = await request(filteredPath, cookie)
  assert.equal(firstResponse.status, 200)
  assert.match(firstResponse.headers.get('cache-control') || '', /no-store/)
  const first = await firstResponse.json()
  assert.equal(first.readOnly, true)
  assert.equal(first.amountUnit, 'toman')
  assert.equal(first.pagination.total, 17)
  assert.equal(first.pagination.totalPages, 2)
  assert.equal(first.data.length, 15)
  assert.ok(first.data.every(item => item.customer_email === email))
  assert.ok(first.data.every(item => item.total_toman === '240000'))
  assert.ok(first.data.every(item => item.item_count === 2))
  assert.ok(first.data.every(item => !Object.hasOwn(item, 'shipping_address')))

  const second = await (await request(filteredPath + '&page=2', cookie)).json()
  assert.equal(second.data.length, 2)
  assert.ok(!second.data.some(row => first.data.some(otherRow => otherRow.id === row.id)))
  const byNumber = await (await request(listPath + '?q=' + ids[0].order_number, cookie)).json()
  assert.equal(byNumber.pagination.total, 1)
  assert.equal(byNumber.data[0].id, String(ids[0].id))
  const byStatus = await (await request(filteredPath + '&status=pending_payment', cookie)).json()
  assert.equal(byStatus.pagination.total, 1)
  assert.equal(byStatus.data[0].status, 'pending_payment')
  const wildcard = await (await request(listPath + '?q=%25', cookie)).json()
  assert.equal(wildcard.pagination.total, 0, 'Wildcards must be treated as literal text')

  const detailResponse = await request(detail, cookie)
  assert.equal(detailResponse.status, 200)
  assert.match(detailResponse.headers.get('cache-control') || '', /no-store/)
  const d = (await detailResponse.json()).data
  assert.equal(d.order_number, String(ids[0].order_number))
  assert.equal(d.customer.email, email)
  assert.equal(d.customer.phone, '+989123455000')
  assert.equal(d.items.length, 1)
  assert.equal(d.items[0].title, 'Recorded snapshot')
  assert.equal(d.items[0].line_total_toman, '240000')
  assert.equal(d.total_toman, '240000')
  assert.ok(!Object.hasOwn(d, 'shipping_address'))
  assert.ok(!Object.hasOwn(d, 'payment'))
  assert.ok(!Object.hasOwn(d, 'customer_id'))

  const [unchanged] = await sql`
    SELECT COUNT(*)::integer AS count FROM commerce_orders WHERE customer_id = ${customer.id}
  `
  assert.equal(unchanged.count, 17, 'Admin reads must not create orders')

  // Synthetic credential, disposable DB only. Rotation must leave other devices intact.
  const testPassword='CI-only admin passphrase 482'
  const salt='ab'.repeat(24)
  const digest=scryptSync(testPassword,Buffer.from(salt,'hex'),64,{N:16384,r:8,p:1}).toString('hex')
  await sql`UPDATE commerce_admins SET password_hash=${'scrypt$16384$8$1
    WHERE token_hash = ${createHash('sha256').update(raw).digest('hex')}`
  assert.equal((await request(listPath, cookie)).status, 401)
  assert.equal((await request(detail, cookie)).status, 401)
  console.log('PASS stage8: admin auth, pagination, status/search, snapshot detail, privacy, revoked session and no mutations.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
+salt+'
    WHERE token_hash = ${createHash('sha256').update(raw).digest('hex')}`
  assert.equal((await request(listPath, cookie)).status, 401)
  assert.equal((await request(detail, cookie)).status, 401)
  console.log('PASS stage8: admin auth, pagination, status/search, snapshot detail, privacy, revoked session and no mutations.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
+digest} WHERE id=${admin.id}`
  const adminEmail='orders-stage8-admin@example.test'
  const login=(password,session='',origin=base,site='same-origin')=>fetch(base+'/api/v1/admin/auth/login',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json','Sec-Fetch-Site':site,...(session?{Cookie:session}:{})},
    body:JSON.stringify({email:adminEmail,password})
  })
  assert.equal((await login(testPassword,cookie,'https://evil.example')).status,403)
  assert.equal((await login(testPassword,cookie,base,'cross-site')).status,403)
  const independent=await login(testPassword)
  assert.equal(independent.status,200)
  const independentCookie=independent.headers.get('set-cookie').match(/dz_admin_session=[A-Za-z0-9_-]{43}/)[0]
  const rotated=await login(testPassword,cookie)
  assert.equal(rotated.status,200)
  const header=rotated.headers.get('set-cookie')
  assert.match(header,/HttpOnly/i)
  assert.match(header,/SameSite=Strict/i)
  assert.match(header,/Path=\/api\/v1\/admin/i)
  const rotatedCookie=header.match(/dz_admin_session=[A-Za-z0-9_-]{43}/)[0]
  assert.notEqual(rotatedCookie,cookie)
  assert.equal((await request(listPath,cookie)).status,401)
  assert.equal((await request(listPath,rotatedCookie)).status,200)
  assert.equal((await request(listPath,independentCookie)).status,200)
  const signout=await fetch(base+'/api/v1/admin/auth/logout',{method:'POST',headers:{Origin:base,Cookie:rotatedCookie}})
  assert.equal(signout.status,200)
  assert.equal((await request(listPath,rotatedCookie)).status,401)
  assert.equal((await request(listPath,independentCookie)).status,200)
  // Seed the last allowed failure, then exercise the limit under concurrency.
  const peerHash=createHash('sha256').update('127.0.0.1').digest('hex')
  await sql`INSERT INTO commerce_admin_login_attempts(email,ip_hash)
    SELECT ${adminEmail},${peerHash} FROM generate_series(1,9)`
  const limited=await Promise.all([login('wrong test password'),login('wrong test password'),login('wrong test password')])
  assert.deepEqual(limited.map(response=>response.status).sort(),[401,429,429])
  assert.equal((await sql`SELECT COUNT(*)::integer AS count FROM commerce_admin_login_attempts WHERE email=${adminEmail}`)[0].count,10)

  await sql`UPDATE commerce_admin_sessions SET revoked_at = now()
    WHERE token_hash = ${createHash('sha256').update(raw).digest('hex')}`
  assert.equal((await request(listPath, cookie)).status, 401)
  assert.equal((await request(detail, cookie)).status, 401)
  console.log('PASS stage8: admin auth, pagination, status/search, snapshot detail, privacy, revoked session and no mutations.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
