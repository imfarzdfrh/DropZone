// Integration test — disposable /dropzone_ci database ONLY.
// Requires npm run build, and is intentionally not runnable against a personal DB.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import postgres from 'postgres'

const url = process.env.DROPZONE_TEST_DATABASE_URL
if (!url || new URL(url).pathname !== '/dropzone_ci') {
  throw new Error('Bulk inventory integration requires disposable /dropzone_ci database')
}
const sql = postgres(url, { max: 1, connect_timeout: 5, prepare: false })
const port = 3137
const origin = 'http://127.0.0.1:' + port
const cookieToken = 'I'.repeat(43)
const cookie = 'dz_admin_session=' + cookieToken
let server
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const request = async (path, { method = 'GET', body, authenticated = true, requestOrigin = origin } = {}) =>
  fetch(origin + path, {
    method,
    headers: {
      ...(authenticated ? { Cookie: cookie } : {}),
      ...(method !== 'GET' ? { Origin: requestOrigin, 'Content-Type': 'application/json' } : {}),
    },
    ...(method !== 'GET' ? { body: JSON.stringify(body) } : {}),
  })
const path = '/api/v1/admin/variants/bulk'
try {
  await sql.unsafe(readFileSync('server/db/migrations/001_commerce_foundation.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/002_commerce_admin.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/003_product_media_gallery.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/009_product_approval_audit.sql', 'utf8'))
  const [category] = await sql`
    INSERT INTO commerce_categories (slug, name_fa)
    VALUES ('bulk-ci-category', 'دسته تست گروهی') RETURNING id
  `
  const [product] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, status, image_url)
    VALUES (${category.id}, 'bulk-ci-product', 'محصول تست گروهی', 'active', 'https://example.test/bulk.png')
    RETURNING id
  `
  const [other] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, status)
    VALUES (${category.id}, 'bulk-ci-incomplete', 'بدون عکس', 'active') RETURNING id
  `
  const [first] = await sql`
    INSERT INTO commerce_product_variants
      (product_id, sku, title, price_toman, sale_price_toman, stock_on_hand, stock_reserved)
    VALUES (${product.id}, 'DZ-BULK-CI-A', 'مدل اول', 2000000, 1700000, 10, 2)
    RETURNING id
  `
  const [second] = await sql`
    INSERT INTO commerce_product_variants
      (product_id, sku, title, price_toman, stock_on_hand, stock_reserved)
    VALUES (${product.id}, 'DZ-BULK-CI-B', 'مدل دوم', 1200000, 6, 1)
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${other.id}, 'DZ-BULK-CI-C', 'مدل ناقص', 0, 0)
  `
  const [admin] = await sql`
    INSERT INTO commerce_admins (email, name, password_hash)
    VALUES ('bulk-ci@example.test', 'Bulk CI', 'not-a-real-login-hash') RETURNING id
  `
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id, token_hash, expires_at)
    VALUES (${admin.id}, ${createHash('sha256').update(cookieToken).digest('hex')},
      now() + interval '1 hour')
  `

  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: { ...process.env, DATABASE_URL: url, PORT: String(port), HOST: '127.0.0.1',
      DROPZONE_ADMIN_ORIGIN: origin, NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true' },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(origin + '/api/v1/health/ready')).ok) { ready = true; break } }
    catch { /* starting */ }
    await sleep(150)
  }
  assert.ok(ready, 'Nuxt server did not start')
  assert.equal((await request(path, { authenticated: false })).status, 401)
  const get = await request(path + '?q=DZ-BULK-CI-&limit=50')
  assert.equal(get.status, 200)
  assert.match(get.headers.get('cache-control') || '', /no-store/)
  const list = (await get.json()).data
  const a = list.find(row => row.sku === 'DZ-BULK-CI-A')
  const b = list.find(row => row.sku === 'DZ-BULK-CI-B')
  const c = list.find(row => row.sku === 'DZ-BULK-CI-C')
  assert.ok(a && b && c)
  assert.equal(a.catalog_candidate, true)
  assert.equal(c.catalog_candidate, false)
  assert.equal(a.price_toman, '2000000')
  assert.equal(a.stock_reserved, 2)
  assert.ok(a.revision)
  const incomplete = (await (await request(path + '?q=DZ-BULK-CI-&needs_review=true')).json()).data
  assert.equal(incomplete.some(row => row.sku === 'DZ-BULK-CI-A'), false)
  assert.equal(incomplete.some(row => row.sku === 'DZ-BULK-CI-C'), true)

  const goodBody = { confirm: true, items: [
    { id: a.id, revision: a.revision, price_toman: '2100000', sale_price_toman: '1800000' },
    { id: b.id, revision: b.revision, stock_on_hand: 8 },
  ] }
  assert.equal((await request(path, { method: 'PATCH', body: goodBody, authenticated: false })).status, 401)
  assert.equal((await request(path, { method: 'PATCH', body: goodBody, requestOrigin: 'https://evil.test' })).status, 403)
  assert.equal((await request(path, { method: 'PATCH', body: { ...goodBody, confirm: false } })).status, 400)
  assert.equal((await request(path, { method: 'PATCH', body: { confirm: true, items: [goodBody.items[0], goodBody.items[0]] } })).status, 400)
  assert.equal((await request(path, { method: 'PATCH', body: { confirm: true, items: [{ ...goodBody.items[0], is_active: false }] } })).status, 400)

  const success = await request(path, { method: 'PATCH', body: goodBody })
  assert.equal(success.status, 200, await success.text())
  const updated = await sql`
    SELECT id::text, price_toman::text, sale_price_toman::text, stock_on_hand
    FROM commerce_product_variants WHERE id IN (${first.id}, ${second.id})
  `
  assert.equal(updated.find(row => row.id === String(first.id)).price_toman, '2100000')
  assert.equal(updated.find(row => row.id === String(first.id)).sale_price_toman, '1800000')
  assert.equal(updated.find(row => row.id === String(second.id)).stock_on_hand, 8)

  const latest = (await (await request(path + '?q=DZ-BULK-CI-&limit=50')).json()).data
  const freshA = latest.find(row => row.sku === 'DZ-BULK-CI-A')
  const freshB = latest.find(row => row.sku === 'DZ-BULK-CI-B')
  assert.equal((await request(path, { method: 'PATCH', body: {
    confirm: true, items: [{ id: freshA.id, revision: freshA.revision, stock_on_hand: 1 }],
  } })).status, 409, 'cannot decrease stock below reserved')
  assert.equal((await request(path, { method: 'PATCH', body: {
    confirm: true, items: [{ id: freshA.id, revision: freshA.revision, price_toman: '1700000' }],
  } })).status, 400, 'cannot make existing discount exceed regular price')

  await sql`UPDATE commerce_product_variants SET updated_at = now() + interval '2 seconds'
    WHERE id = ${first.id}`
  const stale = await request(path, { method: 'PATCH', body: {
    confirm: true, items: [
      { id: freshA.id, revision: freshA.revision, stock_on_hand: 12 },
      { id: freshB.id, revision: freshB.revision, stock_on_hand: 15 },
    ],
  } })
  assert.equal(stale.status, 409, 'stale data must reject entire batch')
  const [afterRollback] = await sql`
    SELECT stock_on_hand FROM commerce_product_variants WHERE id = ${second.id}
  `
  assert.equal(afterRollback.stock_on_hand, 8, 'batch is atomic: no partial writes')
  // Bulk media routes: exact slug license allowlist, no arbitrary URLs, atomic no-overwrite.
  const curatedPhotos = JSON.parse(readFileSync('app/data/curatedProductPhotos.json', 'utf8'))
  const findPhoto = slug => curatedPhotos.find(item => item.slug === slug)
  const mediaPath = '/api/v1/admin/products/images/bulk'
  const [mediaFirst] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, status)
    VALUES (${category.id}, 'sony-playstation-4-pro', 'PS4 Pro Demo', 'active')
    RETURNING id
  `
  const [mediaSecond] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, status)
    VALUES (${category.id}, 'sony-playstation-5-pro', 'PS5 Pro Demo', 'active')
    RETURNING id
  `
  const sourceA = findPhoto('sony-playstation-4-pro')
  const sourceB = findPhoto('sony-playstation-5-pro')
  assert.ok(sourceA && sourceB)
  const initialMediaBatch = { confirm: true, items: [
    { product_id: String(mediaFirst.id), url: sourceA.url },
    { product_id: String(mediaSecond.id), url: sourceB.url },
  ] }
  assert.equal((await request(mediaPath, { method: 'PATCH', body: initialMediaBatch, authenticated: false })).status, 401)
  assert.equal((await request(mediaPath, { method: 'PATCH', body: initialMediaBatch, requestOrigin: 'https://evil.test' })).status, 403)
  assert.equal((await request(mediaPath, { method: 'PATCH', body: { ...initialMediaBatch, confirm: false } })).status, 400)
  assert.equal((await request(mediaPath, { method: 'PATCH', body: {
    confirm: true, items: [initialMediaBatch.items[0], initialMediaBatch.items[0]],
  } })).status, 400)
  assert.equal((await request(mediaPath, { method: 'PATCH', body: {
    confirm: true, items: [{ product_id: String(mediaFirst.id), url: sourceB.url }],
  } })).status, 400, 'exact model slug mismatch must be rejected')
  assert.equal((await request(mediaPath, { method: 'PATCH', body: {
    confirm: true, items: [{ product_id: String(mediaFirst.id), url: 'https://example.com/other.jpg' }],
  } })).status, 400, 'arbitrary links must be rejected')
  assert.equal((await request(mediaPath, { method: 'PATCH', body: {
    confirm: true, items: [{ product_id: String(mediaFirst.id), url: '/api/v1/product-media/12345678-1234-1234-1234-123456789abc.jpg' }],
  } })).status, 404, 'missing uploaded media is not accepted')
  const mediaSaved = await request(mediaPath, { method: 'PATCH', body: initialMediaBatch })
  assert.equal(mediaSaved.status, 200, await mediaSaved.text())
  assert.equal((await sql`SELECT image_url FROM commerce_products WHERE id = ${mediaFirst.id}`)[0].image_url, sourceA.url)
  assert.deepEqual((await sql`SELECT image_urls FROM commerce_products WHERE id = ${mediaSecond.id}`)[0].image_urls, [sourceB.url])
  assert.equal((await request(mediaPath, { method: 'PATCH', body: initialMediaBatch })).status, 409,
    'a previously approved product photo must never be overwritten')

  const [mediaThird] = await sql`
    INSERT INTO commerce_products (category_id, slug, title_fa, status)
    VALUES (${category.id}, 'sony-playstation-vr2', 'PS VR2 Demo', 'active')
    RETURNING id
  `
  const mediaAtomic = await request(mediaPath, { method: 'PATCH', body: {
    confirm: true, items: [
      { product_id: String(mediaThird.id), url: findPhoto('sony-playstation-vr2').url },
      { product_id: String(mediaFirst.id), url: sourceA.url },
    ],
  } })
  assert.equal(mediaAtomic.status, 409)
  assert.equal((await sql`SELECT image_url FROM commerce_products WHERE id = ${mediaThird.id}`)[0].image_url,
    null, 'entire image batch must roll back when any row already has media')
  console.log('PASS: admin bulk photo license allowlist, origin/session security and atomic no-overwrite')

  // Read-only catalog review queue: grounded counts, pagination and admin isolation.
  const auditPath = '/api/v1/admin/catalog-review'
  assert.equal((await request(auditPath, { authenticated: false })).status, 401)
  await sql`
    INSERT INTO commerce_product_variants (product_id, sku, title, price_toman, stock_on_hand)
    VALUES (${other.id}, 'DZ-CAT-BULK-CI-TEMP', 'Demo-priced variant', 999000, 2)
  `
  const auditResponse = await request(auditPath + '?limit=30')
  assert.equal(auditResponse.status, 200)
  assert.match(auditResponse.headers.get('cache-control') || '', /no-store/)
  const audit = await auditResponse.json()
  assert.equal(audit.summary.verified_for_public_sales, 0)
  assert.ok(audit.summary.total_products >= 5)
  assert.ok(audit.summary.curated_seed >= 1)
  assert.ok(audit.summary.missing_photo >= 1)
  assert.ok(audit.summary.missing_specs >= 1)
  assert.ok(audit.summary.no_priced_stock >= 1)
  assert.equal(audit.data.find(row => row.slug === 'bulk-ci-incomplete')?.curated_seed, true)
  assert.equal(audit.data.find(row => row.slug === 'bulk-ci-incomplete')?.missing_photo, true)
  assert.equal(audit.data.find(row => row.slug === 'bulk-ci-product')?.has_priced_stock, true)
  const missingPhoto = await (await request(auditPath + '?issue=missing_photo')).json()
  assert.equal(missingPhoto.data.some(row => row.slug === 'bulk-ci-incomplete'), true)
  assert.equal(missingPhoto.data.every(row => row.missing_photo), true)
  const curated = await (await request(auditPath + '?issue=curated_seed')).json()
  assert.equal(curated.data.every(row => row.curated_seed), true)
  assert.equal(curated.data.some(row => row.slug === 'bulk-ci-incomplete'), true)
  const absent = await (await request(auditPath + '?q=definitely-unlisted-product')).json()
  assert.equal(absent.pagination.total, 0)
  assert.deepEqual(absent.data, [])
  assert.ok(absent.summary.total_products >= audit.summary.active_products)
  const paged = await (await request(auditPath + '?limit=1&page=2')).json()
  assert.equal(paged.data.length, 1)
  assert.equal(paged.pagination.limit, 1)
  assert.equal(paged.pagination.page, 2)
  const seededListResponse = await request('/api/v1/products?q=bulk-ci-incomplete')
  assert.equal(seededListResponse.status, 200)
  const seededList = (await seededListResponse.json()).data
  assert.equal(seededList.find(row => row.slug === 'bulk-ci-incomplete')?.curated_seed, true)
  const handmadeList = (await (await request('/api/v1/products?q=bulk-ci-product')).json()).data
  assert.equal(handmadeList.find(row => row.slug === 'bulk-ci-product')?.curated_seed, false)
  const seededDetailResponse = await request('/api/v1/products/bulk-ci-incomplete')
  assert.equal(seededDetailResponse.status, 200)
  const seededDetail = (await seededDetailResponse.json()).data
  assert.equal(seededDetail.curated_seed, true)
  assert.equal(seededDetail.variants.find(row => row.sku === 'DZ-CAT-BULK-CI-TEMP')?.curated_seed, true)
  console.log('PASS: storefront product list and variant details identify provisional starter catalog data')

  console.log('PASS: admin-only read-only product review counts, filters, pagination and demo markers')

  // Product approval: explicit supplier attestations, authenticated audit and
  // automatic staleness whenever a reviewed SKU or product changes.
  const reviewPath = '/api/v1/admin/product-approvals/' + String(product.id)
  assert.equal((await request(reviewPath, { authenticated: false })).status, 401)
  const reviewInitialResponse = await request(reviewPath)
  assert.equal(reviewInitialResponse.status, 200)
  const reviewInitial = (await reviewInitialResponse.json()).data
  assert.equal(reviewInitial.ready_for_review, false, 'missing specifications should block approval')
  assert.equal(reviewInitial.status, 'unreviewed')
  const approvalData = {
    action: 'approve', fingerprint: reviewInitial.fingerprint,
    supplier_name: 'Local Supplier', supplier_reference: 'INV-CI-001',
    review_note: 'Checked authorized supplier invoice and ownership',
    image_rights_confirmed: true, price_stock_confirmed: true,
    specifications_confirmed: true, fulfillment_confirmed: true,
  }
  assert.equal((await request(reviewPath, { method: 'POST', body: approvalData, authenticated: false })).status, 401)
  assert.equal((await request(reviewPath, { method: 'POST', body: approvalData, requestOrigin: 'https://evil.test' })).status, 403)
  assert.equal((await request(reviewPath, { method: 'POST', body: approvalData })).status, 409,
    'missing required product fields should refuse approval')
  await sql`UPDATE commerce_products
    SET specifications = '{"type":"gaming"}'::jsonb, updated_at = now()
    WHERE id = ${product.id}`
  const snapshot = (await (await request(reviewPath)).json()).data
  assert.equal(snapshot.ready_for_review, true)
  assert.notEqual(snapshot.fingerprint, reviewInitial.fingerprint)
  const readyBody = { ...approvalData, fingerprint: snapshot.fingerprint }
  assert.equal((await request(reviewPath, { method: 'POST', body: approvalData })).status, 409,
    'outdated exact-revision confirmation must be rejected')
  assert.equal((await request(reviewPath, { method: 'POST', body: {
    ...readyBody, image_rights_confirmed: false,
  } })).status, 400, 'every manual attestation must be positive')
  assert.equal((await request(reviewPath, { method: 'POST', body: readyBody })).status, 200)
  assert.equal((await (await request(reviewPath)).json()).data.status, 'approved')
  assert.equal((await request(reviewPath, { method: 'POST', body: readyBody })).status, 409,
    'duplicate confirmations at the same revision must be blocked')
  await sql`
    UPDATE commerce_product_variants
    SET price_toman = price_toman + 1000, updated_at = now()
    WHERE id = ${second.id}
  `
  const staleApproval = (await (await request(reviewPath)).json()).data
  assert.equal(staleApproval.status, 'stale', 'SKU price change must invalidate prior approval')
  assert.equal((await request(reviewPath, { method: 'POST', body: {
    action: 'revoke', fingerprint: staleApproval.fingerprint,
    review_note: 'Supplier quote changed; approval was retracted.',
  } })).status, 200)
  assert.equal((await (await request(reviewPath)).json()).data.status, 'revoked')
  const history = await sql`
    SELECT action, admin_id::text, review_note
    FROM commerce_product_approval_events
    WHERE product_id = ${product.id} ORDER BY id
  `
  assert.deepEqual(history.map(row => row.action), ['approved', 'revoked'])
  assert.equal(history[0].admin_id, String(admin.id))
  try {
    await sql`DELETE FROM commerce_product_approval_events WHERE product_id = ${product.id}`
    assert.fail('Audit delete should be rejected by trigger')
  } catch (error) {
    assert.match(String(error.message), /immutable/)
  }
  console.log('PASS: product approval attestation, fingerprint staleness and immutable audit')

  console.log('PASS: authenticated SKU review, exact version checks, stock and discount safety, atomic bulk edits')
} finally {
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
}
