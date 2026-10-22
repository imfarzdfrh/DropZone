#!/usr/bin/env node
import assert from 'node:assert/strict'

const baseUrl = process.env.DROPZONE_URL || 'http://localhost:3000'

async function json(path) {
  const response = await fetch(new URL(path, baseUrl))
  const body = await response.json()
  assert.equal(response.status, 200, `HTTP ${response.status} on ${path}: ${JSON.stringify(body)}`)
  return body
}

const ready = await json('/api/v1/health/ready')
assert.equal(ready.status, 'ok')

const products = await json('/api/v1/products?page=1&limit=12')
assert.ok(Array.isArray(products.data))
assert.equal(products.amountUnit, 'toman')
assert.ok(Number.isInteger(products.pagination.total))

const categories = await json('/api/v1/categories')
assert.ok(Array.isArray(categories.data))

const brands = await json('/api/v1/brands')
assert.ok(Array.isArray(brands.data))

const filtered = await json('/api/v1/products?category=monitors&brand=asus&page=1')
assert.ok(Array.isArray(filtered.data))

// The deliberately DRAFT example must not leak to public catalog.
assert.ok(!products.data.some((p) => p.slug === 'example-monitor-do-not-publish'))

const invalidSlug = await fetch(new URL('/api/v1/products/INVALID!', baseUrl))
assert.equal(invalidSlug.status, 400)

console.log('PASS: readiness, products, filtering, categories, brands, draft isolation, validation')
