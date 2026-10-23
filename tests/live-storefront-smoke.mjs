#!/usr/bin/env node
// Against your local Nuxt instance, with NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED=true
// and PostgreSQL migrations applied. Does not mutate the database.
import assert from 'node:assert/strict'

const origin = process.env.DROPZONE_URL || 'http://127.0.0.1:3010'
async function request(path) {
  const response = await fetch(new URL(path, origin))
  assert.equal(response.status, 200, path + ': HTTP ' + response.status)
  return response
}
async function getJson(path) {
  const response = await request(path)
  return response.json()
}

const health = await getJson('/api/v1/health/ready')
assert.equal(health.database, 'ready')

const catalog = await getJson('/api/v1/products?page=1&limit=12')
assert.equal(catalog.amountUnit, 'toman')
assert.ok(Array.isArray(catalog.data))
assert.ok(Number.isSafeInteger(catalog.pagination.total))
for (const item of catalog.data) {
  assert.ok(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug))
  assert.ok(item.starting_price_toman === null || /^[0-9]+$/.test(item.starting_price_toman))
  assert.ok(Number.isSafeInteger(item.available_units))
  const detail = await getJson('/api/v1/products/' + item.slug)
  assert.equal(detail.data.slug, item.slug)
  assert.ok(Array.isArray(detail.data.variants))
  for (const variant of detail.data.variants) {
    assert.match(variant.price_toman, /^[0-9]+$/)
    assert.ok(Number.isSafeInteger(variant.available_units))
  }
}
const filtered = await getJson('/api/v1/products?q=does-not-exist-273728')
assert.deepEqual(filtered.data, [])
const invalid = await fetch(new URL('/api/v1/products/INVALID!', origin))
assert.equal(invalid.status, 400)
await request('/shop')
if (catalog.data.length) await request('/products/' + catalog.data[0].slug)

console.log('Live catalog smoke passed: health, listing, detail, amounts, filters, invalid slug, pages.')
