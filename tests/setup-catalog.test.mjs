import test from 'node:test'
import assert from 'node:assert/strict'
import { fromLiveCatalog } from '../server/utils/setup-catalog.ts'

const base = {
  variant_id: '95000000-0000-4000-8000-000000000001',
  sku: 'CPU-7600-BOX',
  product_slug: 'ryzen-5-7600',
  title_fa: 'پردازنده AMD Ryzen 5 7600',
  title_en: 'AMD Ryzen 5 7600',
  brand_slug: 'amd',
  image_url: '/api/v1/product-media/95000000-0000-4000-8000-000000000002.webp',
  price_toman: '25300000',
  available_units: 4,
  specifications: {
    setupSlot: 'cpu',
    setupExactModel: 'AMD Ryzen 5 7600',
    socket: 'AM5',
    tdpW: '65',
    setupSpecSourceUrl: 'https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600.html',
    setupSpecVerifiedOn: '2026-11-04',
    setupReviewed: 'true',
    setupVerifiedFields: 'socket',
  },
}

test('actual PostgreSQL variant gives Toman price, stock, photo and exact SKU ID', () => {
  const part = fromLiveCatalog(base)
  assert.equal(part?.id, 'live:' + base.variant_id)
  assert.equal(part?.catalogVariantId, base.variant_id)
  assert.equal(part?.priceToman, '25300000')
  assert.equal(part?.availableUnits, 4)
  assert.equal(part?.price, 0, 'demo dollars must never masquerade as live prices')
  assert.equal(part?.socket, 'AM5')
  assert.ok(part?.verifiedFields?.includes('socket'))
  assert.equal(part?.imageUrl, base.image_url)
})

test('unsourced/unreviewed product cannot certify any field', () => {
  for (const edit of [
    { setupSpecSourceUrl: 'https://fake-amd.com/cpu' },
    { setupSpecSourceUrl: 'https://example.com/cpu' },
    { setupSpecSourceUrl: 'http://www.amd.com/cpu' },
    { setupReviewed: 'false' },
    { setupSpecVerifiedOn: '2099-01-01' },
    { setupVerifiedFields: 'noSuchField' },
  ]) {
    const part = fromLiveCatalog({ ...base, specifications: { ...base.specifications, ...edit } })
    assert.deepEqual(part?.verifiedFields, [])
  }
})

test('no guessed slot, unknown model, impossible amount or stock leaks into live feed', () => {
  assert.equal(fromLiveCatalog({ ...base, specifications: { ...base.specifications, setupSlot: 'space-ship' } }), null)
  assert.equal(fromLiveCatalog({ ...base, specifications: { ...base.specifications, setupExactModel: '' } }), null)
  assert.equal(fromLiveCatalog({ ...base, price_toman: 'NaN' }), null)
  assert.equal(fromLiveCatalog({ ...base, available_units: -1 }), null)
})

test('strict actual case dimensions are parsed but NOT verified without manufacturer evidence', () => {
  const part = fromLiveCatalog({
    ...base, brand_slug: 'unbranded',
    specifications: {
      setupSlot: 'case', setupExactModel: 'Case Rev A',
      formFactor: 'ATX / Micro-ATX / Mini-ITX',
      gpuClearanceMm: '350', coolerClearanceMm: '165',
      setupVerifiedFields: 'supportsBoards,maxGpuLength,maxCoolerHeight',
      setupReviewed: 'true',
      setupSpecSourceUrl: 'https://example.org/spec',
      setupSpecVerifiedOn: '2026-11-04',
    },
  })
  assert.deepEqual(part?.supportsBoards, ['ATX', 'mATX', 'ITX'])
  assert.equal(part?.maxGpuLength, 350)
  assert.equal(part?.maxCoolerHeight, 165)
  assert.deepEqual(part?.verifiedFields, [])
})
