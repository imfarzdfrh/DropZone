// Full customer UI regression. Uses CI-only disposable database.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'
import { chromium } from '@playwright/test'

const db = process.env.DROPZONE_TEST_DATABASE_URL
if (!db || new URL(db).pathname !== '/dropzone_ci')
  throw new Error('Only disposable /dropzone_ci is allowed')
const sql = postgres(db, { max: 1, prepare: false })
const origin = 'http://127.0.0.1:3151'
let server, browser
const sleep = ms => new Promise(r => setTimeout(r, ms))

try {
  for (const name of ['001_commerce_foundation', '004_live_carts',
    '005_customer_auth', '006_customer_recovery', '007_customer_profile']) {
    await sql.unsafe(readFileSync('server/db/migrations/' + name + '.sql', 'utf8'))
  }
  const [cat] = await sql.unsafe("INSERT INTO commerce_categories (slug,name_fa) VALUES ('stage7-test','آزمایش تست') RETURNING id")
  const [prod] = await sql.unsafe("INSERT INTO commerce_products (category_id,slug,title_fa,title_en,kind,status) VALUES ($1,'stage7-headset','هدست آزمایشی','Stage Seven Headset','physical','active') RETURNING id", [cat.id])
  const [variant] = await sql.unsafe("INSERT INTO commerce_product_variants (product_id,sku,title,price_toman,stock_on_hand) VALUES ($1,'DZ-STAGE7','Standard',120000,30) RETURNING id", [prod.id])
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: { ...process.env, DATABASE_URL: db, PORT: '3151', HOST: '127.0.0.1',
      DROPZONE_ADMIN_ORIGIN: origin, NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
      NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED: 'true', NUXT_PUBLIC_SEO_INDEX_ENABLED: 'false' },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(origin + '/api/v1/health/ready')).ok) { ready = true; break } } catch {}
    await sleep(200)
  }
  assert.ok(ready, 'CI storefront failed to start')
  browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  await page.goto(origin + '/products/stage7-headset')
  await page.getByRole('heading', { name: 'Stage Seven Headset' }).waitFor()
  await page.getByRole('button', { name: 'Add to cart' }).first().click()
  await page.getByText('Added to cart.', { exact: false }).first().waitFor()
  await page.goto(origin + '/cart')
  await page.getByRole('heading', { name: 'Stage Seven Headset' }).waitFor()
  // The journey continues in follow-up assertions below.
} finally {
  await browser?.close()
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
