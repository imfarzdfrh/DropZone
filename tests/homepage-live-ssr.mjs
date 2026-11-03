// Real integration regression: live DB-enabled home must keep brand layout without selling fictional sample products.
// CI-only disposable Postgres database: never point this at a developer's local DB.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'
import { createHash } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const connection = process.env.DROPZONE_TEST_DATABASE_URL
if (!connection || new URL(connection).pathname !== '/dropzone_ci') {
  throw new Error('Set DROPZONE_TEST_DATABASE_URL to the disposable /dropzone_ci database only')
}
const sql = postgres(connection, { max: 1, prepare: false, connect_timeout: 5 })
const port = 3119
const base = 'http://127.0.0.1:' + port
let server
const uploadDir = await mkdtemp(join(tmpdir(), 'dz-ci-media-'))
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
  // Simulate an existing single-image product before the forward-only gallery migration.
  await sql`
    UPDATE commerce_products SET image_url = 'https://example.com/legacy-monitor.jpg'
    WHERE id = ${product.id}::uuid
  `
  await sql.unsafe(readFileSync('server/db/migrations/003_product_media_gallery.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/002_commerce_admin.sql', 'utf8'))
  const [migrated] = await sql`
    SELECT image_urls FROM commerce_products WHERE id = ${product.id}::uuid
  `
  assert.deepEqual(migrated.image_urls, ['https://example.com/legacy-monitor.jpg'])
  // Admin can publish and reorder a multi-image gallery, keeping cover in sync.
  const urls = ['https://example.com/front.webp', 'https://example.com/back.webp']
  await sql`
    UPDATE commerce_products SET image_urls = ${sql.json(urls)}, image_url = ${urls[0]}
    WHERE id = ${product.id}::uuid
  `
  await sql`
    INSERT INTO commerce_product_variants
      (product_id, sku, title, price_toman, sale_price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-HOMEPAGE-SMOKE-001', 'Discounted model', 12500000, 11500000, 9)
    ON CONFLICT (sku) DO UPDATE SET sale_price_toman = EXCLUDED.sale_price_toman
  `
  // The cheaper non-discounted variant must never be used as a fake original price.
  await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${product.id}, 'DZ-HOMEPAGE-SMOKE-002', 'Cheaper full-price model', 1000000, 9)
  `
  const [draft] = await sql`
    INSERT INTO commerce_products (slug, category_id, title_fa, title_en, kind, status)
    VALUES ('homepage-draft-deal', ${category.id}, 'محصول پیش نویس', 'Draft Deal Hidden', 'physical', 'draft')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_product_variants
      (product_id, sku, title, price_toman, sale_price_toman, stock_on_hand)
    VALUES (${draft.id}, 'DZ-HOMEPAGE-DRAFT-001', 'Hidden', 10000000, 1000000, 8)
  `
  const [soldOut] = await sql`
    INSERT INTO commerce_products (slug, category_id, title_fa, title_en, kind, status)
    VALUES ('homepage-soldout-deal', ${category.id}, 'محصول ناموجود', 'Out of Stock Hidden', 'physical', 'active')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_product_variants
      (product_id, sku, title, price_toman, sale_price_toman, stock_on_hand)
    VALUES (${soldOut.id}, 'DZ-HOMEPAGE-OUT-001', 'Zero inventory', 10000000, 1000000, 0)
  `
  const token = 'a'.repeat(43)
  const [admin] = await sql`
    INSERT INTO commerce_admins (email, name, password_hash)
    VALUES ('media-ci@dropzone.example', 'Media CI', 'ci-not-a-login')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id, token_hash, expires_at)
    VALUES (${admin.id}, ${createHash('sha256').update(token).digest('hex')}, now() + interval '1 hour')
  `
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(port), HOST: '127.0.0.1',
      DATABASE_URL: connection,
      DROPZONE_ADMIN_ORIGIN: base,
      DROPZONE_UPLOAD_DIR: uploadDir,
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
  // Real authenticated multipart upload; reject unauthenticated and invalid image content.
  const media = '/api/v1/admin/media'
  const png = Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1])
  const file = new FormData()
  file.append('file', new Blob([png], { type: 'image/png' }), 'monitor.png')
  assert.equal((await fetch(base + media, { method: 'POST', body: file, headers: { Origin: base } })).status, 401)
  const badForm = new FormData()
  badForm.append('file', new Blob(['<svg>fake</svg>'], { type: 'image/png' }), 'fake.png')
  const cookie = 'dz_admin_session=' + token
  assert.equal((await fetch(base + media, {
    method: 'POST', body: badForm, headers: { Origin: base, Cookie: cookie }
  })).status, 415)
  const upload = await fetch(base + media, {
    method: 'POST', body: file, headers: { Origin: base, Cookie: cookie }
  })
  assert.equal(upload.status, 200)
  const uploadedUrl = (await upload.json()).data.url
  assert.match(uploadedUrl, /^\/api\/v1\/product-media\/[0-9a-f-]+\.png$/)
  const served = await fetch(base + uploadedUrl)
  assert.equal(served.status, 200)
  assert.equal(served.headers.get('content-type'), 'image/png')
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(new Uint8Array(await served.arrayBuffer()), png)
  assert.equal((await fetch(base + '/api/v1/product-media/invalid.png')).status, 404)
  const homeResponse = await fetch(base + '/')
  assert.equal(homeResponse.status, 200)
  const home = await homeResponse.text()
  for (const marker of [
    'dz-hero', 'dz-service-strip', 'dz-category-tiles', 'dz-hot-deals',
    'dz-live-home', 'dz-digital-banner',
  ]) assert.ok(home.includes(marker), 'Missing homepage section: ' + marker)
  // Live storefront must keep designed sections, but not render fake product cards.
  assert.doesNotMatch(home, /Pulse Wireless Headset|Strike 75 Mechanical Keyboard/)
  assert.doesNotMatch(home, />THE EDIT<|>Selected products</)
  assert.match(home, /Homepage Smoke Monitor/)
  assert.match(home, /shop\?collection=deals/)
  assert.match(home, /11[,.]500[,.]000/)
  assert.match(home, /12[,.]500[,.]000/)
  // Sold-out products may legitimately appear in Latest Products, but never Hot Deals.
  const liveDealsSection = home.match(/<section[^>]*dz-live-hot-deals[\s\S]*?<\/section>/)?.[0] || ''
  assert.ok(liveDealsSection, 'Live deals section should be rendered')
  assert.ok(!liveDealsSection.includes('Draft Deal Hidden'))
  assert.ok(!liveDealsSection.includes('Out of Stock Hidden'))
  const dealResponse = await fetch(base + '/api/v1/products/deals?limit=4')
  assert.equal(dealResponse.status, 200)
  const deals = await dealResponse.json()
  assert.equal(deals.currency, 'IRT')
  assert.equal(deals.amountUnit, 'toman')
  assert.equal(deals.pagination.total, 1)
  assert.equal(deals.data.length, 1)
  assert.equal(deals.data[0].slug, 'homepage-smoke-monitor')
  assert.equal(deals.data[0].regular_price_toman, '12500000')
  assert.equal(deals.data[0].sale_price_toman, '11500000')
  assert.equal(deals.data[0].saved_amount_toman, '1000000')
  assert.equal(deals.data[0].discount_percent, 8)
  assert.equal(deals.data[0].starting_price_toman, '11500000')
  const allDeals = await fetch(base + '/shop?collection=deals')
  assert.equal(allDeals.status, 200)
  assert.match(await allDeals.text(), /Homepage Smoke Monitor/)
  assert.equal((await (await fetch(base + '/api/v1/products/deals?page=2&limit=1')).json()).data.length, 0)
  const sampleShop = await fetch(base + '/shop?catalog=demo&collection=deals')
  assert.equal(sampleShop.status, 200)
  const sampleHtml = await sampleShop.text()
  assert.match(sampleHtml, /Homepage Smoke Monitor/)
  assert.doesNotMatch(sampleHtml, /Pulse Wireless Headset/)
  const demoDetails = await fetch(base + '/product/forge-gaming-desktop-109', { redirect: 'manual' })
  assert.ok([301, 302, 303, 307, 308].includes(demoDetails.status), 'Legacy demo detail must redirect to the real shop')
  assert.match(demoDetails.headers.get('location') || '', /\/shop(?:[?#]|$)/)
  const liveShop = await fetch(base + '/shop')
  assert.equal(liveShop.status, 200)
  assert.match(await liveShop.text(), /Homepage Smoke Monitor/)
  // Updating the admin-managed sale price removes this deal immediately.
  await sql`
    UPDATE commerce_product_variants SET sale_price_toman = NULL
    WHERE sku = 'DZ-HOMEPAGE-SMOKE-001'
  `
  const afterRemove = await (await fetch(base + '/api/v1/products/deals')).json()
  assert.equal(afterRemove.pagination.total, 0)
  assert.deepEqual(afterRemove.data, [])
  const homeAfter = await (await fetch(base + '/')).text()
  assert.match(homeAfter, /No in-stock active products with a real discount/)
  assert.match(homeAfter, /dz-live-home/)
  const liveDetails = await fetch(base + '/products/homepage-smoke-monitor')
  assert.equal(liveDetails.status, 200)
  assert.match(await liveDetails.text(), /12[,.]?500[,.]?000|۱۲[٬,.]?۵۰۰[٬,.]?۰۰۰/)
  const detailJSON = await (await fetch(base + '/api/v1/products/homepage-smoke-monitor')).json()
  assert.deepEqual(detailJSON.data.image_urls, ['https://example.com/front.webp', 'https://example.com/back.webp'])
  // Already consumed the original response above; request again for gallery SSR.
  const galleryHtml = await (await fetch(base + '/products/homepage-smoke-monitor')).text()
  assert.match(galleryHtml, /dz-product-gallery-thumbs/)
  assert.match(galleryHtml, /dz-gallery-stage/)
  assert.match(galleryHtml, /dz-gallery-count/)
  assert.match(galleryHtml, /Previous image|تصویر قبلی/)
  assert.match(galleryHtml, /Next image|تصویر بعدی/)
  assert.match(galleryHtml, /front.webp/)
  assert.match(galleryHtml, /back.webp/)
  // Authenticated admin list exposes seeded products with a reliable, filterable count.
  const listResponse = await fetch(base + '/api/v1/admin/products?category=homepage-smoke-monitors&page=1&limit=20', {
    headers: { Cookie: cookie },
  })
  assert.equal(listResponse.status, 200)
  const list = await listResponse.json()
  assert.ok(list.pagination.total >= 1)
  assert.ok(list.data.some(row => row.id === product.id))
  assert.equal((await fetch(base + '/api/v1/admin/products')).status, 401)

  // Newly uploaded media can be selected as the product's cover, and reordered safely.
  const updateBody = {
    slug: 'homepage-smoke-monitor',
    category_slug: 'homepage-smoke-monitors',
    brand_slug: null,
    title_fa: 'مانیتور تستی',
    title_en: 'Homepage Smoke Monitor',
    description_fa: 'تصاویر آپلودی مدیر فروشگاه',
    kind: 'physical',
    status: 'active',
    specifications: {},
    image_urls: [uploadedUrl, ...urls],
  }
  const changed = await fetch(base + '/api/v1/admin/products/' + product.id, {
    method: 'PUT',
    headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(updateBody),
  })
  assert.equal(changed.status, 200)
  const details = await fetch(base + '/api/v1/admin/products/' + product.id, { headers: { Cookie: cookie } })
  assert.equal(details.status, 200)
  const revised = (await details.json()).data
  assert.equal(revised.image_url, uploadedUrl)
  assert.deepEqual(revised.image_urls, [uploadedUrl, ...urls])
  const publicDetails = (await (await fetch(base + '/api/v1/products/homepage-smoke-monitor')).json()).data
  assert.equal(publicDetails.image_url, uploadedUrl)
  assert.deepEqual(publicDetails.image_urls, [uploadedUrl, ...urls])
  console.log('PASS: live deals, same-variant prices, admin catalog filters, authenticated photo upload and saved cover.')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
  await rm(uploadDir, { recursive: true, force: true })
}
