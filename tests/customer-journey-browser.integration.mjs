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
// Browsers accept Secure cookies on localhost as a development exception.
// Never disable Secure in production to accommodate an HTTP test host.
const origin = 'http://localhost:3151'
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
    env: { ...process.env, DATABASE_URL: db, PORT: '3151', HOST: '0.0.0.0',
      DROPZONE_ADMIN_ORIGIN: origin, NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
      NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED: 'true', NUXT_PUBLIC_SEO_INDEX_ENABLED: 'false' },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(origin + '/api/v1/health/ready')).ok) { ready = true; break } } catch { /* service starting */ }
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
  // Guest cart must transfer into the real server-owned account.
  await page.goto(origin + '/signup')
  await page.locator('.auth-status[role="note"]').filter({ hasText: 'Customer sessions are secured.' }).waitFor()
  await page.locator('#display-name').fill('CI User One')
  await page.locator('#email').fill('stage7-user-one@example.test')
  await page.locator('#password').fill('CI-only-strong-password-2026')
  await page.locator('input[name="terms"]').check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/account')
  await page.locator('.dz-dashboard').waitFor()
  const cookies = await context.cookies(origin)
  assert.ok(cookies.some(item => item.name === 'dz_customer_session' && item.httpOnly))
  const ownedCart = await context.request.get(origin + '/api/v1/cart')
  assert.equal((await ownedCart.json()).data.count, 1)

  const [owner] = await sql.unsafe("SELECT id FROM commerce_customers WHERE email = 'stage7-user-one@example.test'")
  assert.ok(owner.id, 'Browser signup must create the customer in PostgreSQL')
  // Existing orders are read-only; fixtures here never run through checkout.
  for (let n = 0; n < 12; n++) {
    const state = n === 0 ? 'pending_payment' : n === 1 ? 'delivered' : 'paid'
    const [order] = await sql.unsafe(
      'INSERT INTO commerce_orders (customer_id,status,subtotal_toman,total_toman) VALUES ($1,$2,120000,120000) RETURNING id',
      [owner.id, state],
    )
    await sql.unsafe(
      "INSERT INTO commerce_order_items (order_id,variant_id,sku_snapshot,title_snapshot,quantity,unit_price_toman,line_total_toman) VALUES ($1,$2,'DZ-STAGE7','Stage Seven Headset',1,120000,120000)",
      [order.id, variant.id],
    )
  }

  await page.goto(origin + '/account/orders')
  await page.waitForFunction(() => document.querySelectorAll('.dz-orders-v2-order').length === 10)
  assert.match(await page.locator('.dz-orders-v2-stats').innerText(), /12/)
  const expand = page.locator('.dz-orders-v2-details-trigger').first()
  await expand.click()
  assert.equal(await expand.getAttribute('aria-expanded'), 'true')
  const detailsId = await expand.getAttribute('aria-controls')
  assert.ok(detailsId)
  assert.equal(await page.locator('#' + detailsId).isVisible(), true)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.waitForFunction(() => document.querySelectorAll('.dz-orders-v2-order').length === 2)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))

  await page.goto(origin + '/account')
  await page.locator('.dz-dash-recent-order').first().waitFor()
  assert.equal(await page.locator('.dz-dash-recent-order').count(), 3)
  assert.match(await page.locator('.dz-dash-stats').innerText(), /12/)

  await page.goto(origin + '/account/profile')
  await page.locator('#real-profile-name').fill('Updated CI User')
  await page.locator('#real-profile-phone').fill('+989121112233')
  await page.locator('#real-profile-bio').fill('Browser UAT fixture')
  assert.equal(await page.locator('#real-profile-email').isEditable(), false)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByText('Your profile was saved to your account.').waitFor()
  await page.reload()
  await page.waitForFunction(() => document.querySelector('#real-profile-name')?.value === 'Updated CI User')
  assert.equal(await page.locator('#real-profile-bio').inputValue(), 'Browser UAT fixture')

  await page.goto(origin + '/checkout')
  await page.getByRole('heading', { name: 'Review your live cart' }).waitFor()
  await page.locator('.dz-live-preview-item').first().waitFor()
  assert.equal(await page.getByRole('button', { name: 'Payment unavailable' }).isDisabled(), true)
  assert.equal(await page.locator('.dz-live-preview input').count(), 0)
  const [counts] = await sql.unsafe('SELECT COUNT(*)::integer AS total FROM commerce_orders WHERE customer_id=$1', [owner.id])
  assert.equal(counts.total, 12, 'Reviewing the cart cannot place an order')

  // Second account in a separate browser context cannot see the first
  // customer's cart, profile, or seeded order history.
  const otherContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const otherPage = await otherContext.newPage()
  otherPage.setDefaultTimeout(15000)
  await otherPage.goto(origin + '/signup')
  await otherPage.locator('#display-name').fill('CI User Two')
  await otherPage.locator('#email').fill('stage7-user-two@example.test')
  await otherPage.locator('#password').fill('CI-only-strong-password-2026')
  await otherPage.locator('input[name="terms"]').check()
  await otherPage.getByRole('button', { name: 'Create account' }).click()
  await otherPage.waitForURL('**/account')
  await otherPage.locator('.dz-dashboard').waitFor()
  const secondOrders = await otherContext.request.get(origin + '/api/v1/customer/orders')
  assert.equal(secondOrders.status(), 200)
  assert.equal((await secondOrders.json()).summary.total, 0)
  const secondCart = await otherContext.request.get(origin + '/api/v1/cart')
  assert.equal((await secondCart.json()).data.count, 0)
  await otherPage.goto(origin + '/account/orders')
  await otherPage.getByRole('heading', { name: 'No orders in your account yet' }).waitFor()
  await otherContext.close()

  await page.goto(origin + '/account')
  // Sidebar sign-out may be hidden at 390px; exercise the visible mobile
  // account menu rather than forcing a click on an invisible control.
  await page.locator('.header-profile-trigger').click()
  await page.locator('#account-menu').getByRole('button', { name: 'Log out' }).click()
  // AccountShell may redirect to /login as soon as the session disappears,
  // before the header's home navigation completes. Either public destination
  // is valid; the security invariant is that the private API returns 401.
  await page.waitForURL(url => url.pathname === '/' || url.pathname === '/login')
  assert.equal((await context.request.get(origin + '/api/v1/customer/orders')).status(), 401)
  await page.goto(origin + '/account/orders')
  await page.waitForURL('**/login')
  console.log('PASS stage7: real signup, guest cart transfer, history, pagination, profile, checkout lock, signout.')

} finally {
  await browser?.close()
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
