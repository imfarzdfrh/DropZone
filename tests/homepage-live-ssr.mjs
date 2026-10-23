// Real integration regression: live DB-enabled home must keep all original homepage sections.
// CI-only disposable Postgres database: never point this at a developer's local DB.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'

const connection = process.env.DROPZONE_TEST_DATABASE_URL
if (!connection || new URL(connection).pathname !== '/dropzone_ci') {
  throw new Error('Set DROPZONE_TEST_DATABASE_URL to the disposable /dropzone_ci database only')
}
const sql = postgres(connection, { max: 1, prepare: false, connect_timeout: 5 })
const port = 3119
const base = 'http://127.0.0.1:' + port
let server
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
try {
  await sql.unsafe(readFileSync('server/db/migrations/001_commerce_foundation.sql', 'utf8'))
  const [category] = await sql`
    INSERT INTO commerce_categories (slug, name_fa, name_en)
    VALUES ('homepage-smoke-monitors', 'مانیتور تست', 'Smoke Monitors')
    ON CONFLICT (slug) DO UPDATE SET name_en = EXCLUDED.name_en
    RETURNING id
  `
  const [product] = await sql`
    INSERT INTO commerce_products (slug, category_id, title_fa, title_en, kind, status)
    VALUES ('homepage-smoke-monitor', ${category.id}, 'مانیتور تستی', 'Homepage Smoke Monitor', 'physical', 'active')
    ON CONFLICT (slug) DO UPDATE SET status = EXCLUDED.status
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-HOMEPAGE-SMOKE-001', 'Default', 12500000, 9)
    ON CONFLICT (sku) DO NOTHING
  `
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(port), HOST: '127.0.0.1',
      DATABASE_URL: connection,
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
    },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/api/v1/health/ready')).ok) { ready = true; break }
    } catch { /* starting */ }
    await sleep(150)
  }
  assert.ok(ready, 'Commerce server failed to start')
  const homeResponse = await fetch(base + '/')
  assert.equal(homeResponse.status, 200)
  const home = await homeResponse.text()
  for (const marker of [
    'dz-hero', 'dz-service-strip', 'dz-category-tiles', 'dz-hot-deals',
    'dz-live-home', 'THE EDIT', 'dz-digital-banner', 'Bestsellers',
  ]) assert.ok(home.includes(marker), 'Missing homepage section: ' + marker)
  assert.match(home, /Homepage Smoke Monitor/)
  assert.match(home, /shop\?catalog=demo(?:&amp;|&)collection=deals/)
  const sampleShop = await fetch(base + '/shop?catalog=demo&collection=deals')
  assert.equal(sampleShop.status, 200)
  assert.match(await sampleShop.text(), /Pulse Wireless Headset/)
  const demoDetails = await fetch(base + '/product/forge-gaming-desktop-109')
  assert.equal(demoDetails.status, 200)
  assert.match(await demoDetails.text(), /Demo listing/)
  const liveShop = await fetch(base + '/shop')
  assert.equal(liveShop.status, 200)
  assert.match(await liveShop.text(), /Homepage Smoke Monitor/)
  const liveDetails = await fetch(base + '/products/homepage-smoke-monitor')
  assert.equal(liveDetails.status, 200)
  assert.match(await liveDetails.text(), /12[,.]?500[,.]?000|۱۲[٬,.]?۵۰۰[٬,.]?۰۰۰/)
  console.log('PASS: real PostgreSQL homepage includes live latest + restored sections + separate demo links.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
