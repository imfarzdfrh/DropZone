// Real-order foundation tests run on a disposable PostgreSQL database ONLY.
// No public order creator, stock capture or bank gateway is enabled.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'

const db = process.env.DROPZONE_TEST_DATABASE_URL
if (!db || new URL(db).pathname !== '/dropzone_ci')
  throw new Error('Live-order foundation integration requires disposable /dropzone_ci')
const sql = postgres(db, { max: 1, prepare: false, connect_timeout: 5 })
const base = 'http://127.0.0.1:3178'
const token = 'live_order_hold_ci_admin_20261107'.padEnd(43, '_')
const hash = v => createHash('sha256').update(v).digest('hex')
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const path = '/api/v1/admin/live-order-holds/sweep-expired'
const request = (url, { cookie, origin = base, method = 'GET', body } = {}) => fetch(base + url, {
  method,
  headers: {
    ...(cookie ? { Cookie: cookie } : {}),
    ...(method === 'POST' ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
  },
  ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
})
let server

try {
  for (const file of [
    '001_commerce_foundation', '002_commerce_admin',
    '011_live_order_reservations',
  ]) await sql.unsafe(readFileSync('server/db/migrations/' + file + '.sql','utf8'))

  const [admin] = await sql`
    INSERT INTO commerce_admins (email,name,password_hash)
    VALUES ('ci-live-orders-admin@example.test','Live order tester','ci-only')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id,token_hash,expires_at)
    VALUES (${admin.id},${hash(token)},now()+interval '2 hours')
  `
  const auth = 'dz_admin_session=' + token
  const [customer] = await sql`
    INSERT INTO commerce_customers (email,full_name)
    VALUES ('ci-live-orders@example.test','Live order tester') RETURNING id
  `
  const [category] = await sql`
    INSERT INTO commerce_categories (slug,name_fa)
    VALUES ('live-order-ci','دسته تست سفارش واقعی') RETURNING id
  `
  const [product] = await sql`
    INSERT INTO commerce_products (category_id,slug,title_fa,status)
    VALUES (${category.id},'live-order-ci-product','تست سفارش واقعی','active')
    RETURNING id
  `
  const variants = []
  for (let i=0; i<4; i++) {
    const [variant] = await sql`
      INSERT INTO commerce_product_variants
        (product_id,sku,title,price_toman,stock_on_hand,stock_reserved)
      VALUES (${product.id},${'DZ-LIVE-HOLD-CI-'+i},
        ${'CI variant '+i},250000,10,${i===0?2:1})
      RETURNING id
    `
    variants.push(variant.id)
  }

  async function addOrder(name, rows, paymentPending = false) {
    const [o] = await sql`
      INSERT INTO commerce_orders (customer_id,subtotal_toman,total_toman)
      VALUES (${customer.id},250000,250000) RETURNING id
    `
    await sql`
      INSERT INTO commerce_live_order_requests
        (customer_id,request_key,request_fingerprint,order_id)
      VALUES (${customer.id},${'ci-live-order-'+name},${'1'.repeat(64)},${o.id})
    `
    for(const row of rows) {
      await sql`
        INSERT INTO commerce_live_order_holds (order_id,variant_id,quantity)
        VALUES (${o.id},${variants[row.variant]},${row.quantity})
      `
      if(row.expired) await sql`
        UPDATE commerce_live_order_holds
        SET created_at=now()-interval '40 minutes',
          expires_at=now()-interval '20 minutes'
        WHERE order_id=${o.id} AND variant_id=${variants[row.variant]}
      `
    }
    if(paymentPending) await sql`
      INSERT INTO commerce_payments (order_id,provider,amount_toman,status)
      VALUES (${o.id},'test-provider-never-contacted',250000,'pending')
    `
    return o.id
  }

  const expiredOrder = await addOrder('expired', [
    {variant:0,quantity:2,expired:true},
    {variant:1,quantity:1,expired:false},
  ])
  const paymentProtected = await addOrder('protected', [
    {variant:2,quantity:1,expired:true},
  ], true)
  const activeOrder = await addOrder('active', [
    {variant:3,quantity:1,expired:false},
  ])

  server = spawn(process.execPath,['.output/server/index.mjs'],{
    env:{
      ...process.env,
      DATABASE_URL:db,PORT:'3178',HOST:'127.0.0.1',
      DROPZONE_ADMIN_ORIGIN:base,
      DROPZONE_LIVE_ORDER_SWEEP_ENABLED:'true',
    },
    stdio:'ignore',
  })
  let ready=false
  for(let i=0;i<120;i++){
    try{if((await request('/api/v1/health/ready')).ok){ready=true;break}}catch{ /* server is still starting */ }
    await sleep(150)
  }
  assert.ok(ready,'CI Nuxt server not ready')

  assert.equal((await request(path,{method:'POST',body:{confirm:'expire_unpaid_live_reservations'}})).status,401)
  assert.equal((await request(path,{method:'POST',cookie:auth,origin:'https://evil.test',
    body:{confirm:'expire_unpaid_live_reservations'}})).status,403)
  assert.equal((await request(path,{method:'POST',cookie:auth,body:{confirm:true}})).status,400)
  assert.equal((await request('/api/v1/admin/live-order-holds/health')).status,401)
  const health = await request('/api/v1/admin/live-order-holds/health',{cookie:auth})
  assert.equal(health.status,200)
  const counts = (await health.json()).data
  assert.equal(counts.held_rows,4)
  assert.equal(counts.expired_orders,2)
  assert.equal(counts.payment_review_orders,1)
  assert.equal(counts.public_checkout_enabled,false)

  // Two competing cleanup requests must never double-release inventory.
  const sweeps = await Promise.all([
    request(path,{method:'POST',cookie:auth,body:{confirm:'expire_unpaid_live_reservations'}}),
    request(path,{method:'POST',cookie:auth,body:{confirm:'expire_unpaid_live_reservations'}}),
  ])
  assert.deepEqual(sweeps.map(s=>s.status),[200,200])
  const results = await Promise.all(sweeps.map(s=>s.json()))
  assert.equal(results[0].data.cancelled+results[1].data.cancelled,1)
  assert.equal(results[0].data.payment_verified,false)
  assert.equal(results[1].data.order_created,false)

  const orders = await sql`
    SELECT id::text, status FROM commerce_orders
    WHERE id IN (${expiredOrder},${paymentProtected},${activeOrder})
  `
  const status = new Map(orders.map(o=>[String(o.id),String(o.status)]))
  assert.equal(status.get(String(expiredOrder)),'cancelled')
  assert.equal(status.get(String(paymentProtected)),'pending_payment')
  assert.equal(status.get(String(activeOrder)),'pending_payment')
  const rows = await sql`
    SELECT id::text AS id,stock_on_hand,stock_reserved
    FROM commerce_product_variants
    WHERE id IN (${variants[0]},${variants[1]},${variants[2]},${variants[3]})
  `
  const stocks = new Map(rows.map(v=>[String(v.id),v]))
  assert.equal(stocks.get(String(variants[0])).stock_reserved,0)
  assert.equal(stocks.get(String(variants[1])).stock_reserved,0)
  assert.equal(stocks.get(String(variants[2])).stock_reserved,1)
  assert.equal(stocks.get(String(variants[3])).stock_reserved,1)
  assert.ok(rows.every(row=>Number(row.stock_on_hand)===10),
    'Expiry must never change on-hand inventory')
  const holdStates = await sql`
    SELECT order_id::text, state FROM commerce_live_order_holds
    WHERE order_id IN (${expiredOrder},${paymentProtected},${activeOrder})
  `
  assert.deepEqual(holdStates.filter(h=>h.order_id===String(expiredOrder))
    .map(h=>h.state).sort(),['released','released'])
  assert.equal(holdStates.find(h=>h.order_id===String(paymentProtected)).state,'held')

  const events = await sql`
    SELECT order_id::text AS order_id,event_type,actor_admin_id::text AS actor
    FROM commerce_live_order_events
    WHERE order_id IN (${expiredOrder},${paymentProtected})
  `
  assert.equal(events.filter(e=>e.event_type==='hold_expired').length,1)
  assert.equal(events.filter(e=>e.event_type==='payment_reconciliation_hold').length>=1,true)
  assert.ok(events.every(e=>e.actor===String(admin.id)))
  await assert.rejects(
    sql`DELETE FROM commerce_live_order_events WHERE order_id=${expiredOrder}`,
    /immutable/,
  )
  const [rechecked] = await sql`
    SELECT COUNT(*)::integer AS count FROM commerce_live_order_holds
    WHERE order_id=${expiredOrder} AND state='held'
  `
  assert.equal(rechecked.count,0)

  console.log('PASS live order foundation: admin/Origin guards, idempotent concurrent sweep, payment-protected holds, immutable audit; no gateway/payment.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({timeout:1})
}
