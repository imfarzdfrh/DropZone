import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEMO_CATALOG_PRICES_TOMAN, demoStockForSku } from '../scripts/demo-catalog-price-guide.mjs'

const catalog = readFileSync(new URL('../server/db/seeds/002_curated_gaming_catalog.sql', import.meta.url), 'utf8')
const categories = new Set(['consoles','monitors','computers','peripherals','games','digital','furniture','vr'])
const curated = [...catalog.matchAll(/\('([^']+)', '([^']+)', '([^']+)', '([^']+)', '([^']+)'\)/g)]
  .filter(row => categories.has(row[2]))
  .map(row => ({ slug: row[1], category: row[2] }))

test('demo guide explicitly matches all 122 curated catalog models, with no missing extras', () => {
  assert.equal(curated.length, 122)
  assert.equal(DEMO_CATALOG_PRICES_TOMAN.size, curated.length)
  for (const row of curated) {
    assert.ok(DEMO_CATALOG_PRICES_TOMAN.has(row.slug), row.slug)
    const price = DEMO_CATALOG_PRICES_TOMAN.get(row.slug)
    assert.match(price, /^[1-9][0-9]*$/)
    assert.equal(BigInt(price) % 1000000n, 0n)
    assert.ok(BigInt(price) >= 1000000n, 'price cannot be zero')
    assert.ok(BigInt(price) <= 1500000000n, 'demo price sanity ceiling')
  }
})

test('distinct products have distinct approximate anchor prices', () => {
  const pick = slug => Number(DEMO_CATALOG_PRICES_TOMAN.get(slug))
  assert.ok(pick('sony-playstation-5-pro') > pick('sony-playstation-5-slim-disc-edition'))
  assert.ok(pick('sony-playstation-5-slim-disc-edition') > pick('sony-dualsense-wireless-controller'))
  assert.ok(pick('nvidia-geforce-rtx-5090-graphics-card') > pick('nvidia-geforce-rtx-5060-graphics-card'))
  assert.ok(pick('asus-rog-swift-pg32ucdm') > pick('asus-tuf-gaming-vg249q3a'))
  assert.ok(pick('secretlab-titan-evo-gaming-chair') > pick('steelseries-qck-heavy-mousepad'))
})

test('demo stock is stable and limited to 2 or 3 for curated SKUs', () => {
  const stocks = curated.map(row => {
    const sku = 'DZ-CAT-' + row.slug.toUpperCase()
    const first = demoStockForSku(sku)
    assert.equal(first, demoStockForSku(sku))
    assert.ok(first === 2 || first === 3)
    return first
  })
  assert.equal(demoStockForSku('customer-manual-sku'), null)
  assert.ok(stocks.includes(2))
  assert.ok(stocks.includes(3))
})

test('seed tool is guarded against remote/production databases and defaults to preview', () => {
  const script = readFileSync(new URL('../scripts/seed-demo-catalog-prices.mjs', import.meta.url), 'utf8')
  assert.match(script, /parsed\.pathname !== '\/dropzone_dev'/)
  assert.match(script, /parsed\.port !== '5434'/)
  assert.match(script, /NODE_ENV === 'production'/)
  assert.match(script, /argumentsList\.includes\('--apply'\)/)
  assert.match(script, /price_toman = 0 AND v\.sale_price_toman IS NULL/)
  assert.match(script, /v\.stock_on_hand = 0 AND v\.stock_reserved = 0/)
  assert.match(script, /sql\.begin\(async tx =>/)
})
