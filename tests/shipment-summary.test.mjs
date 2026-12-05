import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeShipment } from '../server/utils/shipment-summary.ts'

const packageLine = {
  variant_id: 'sample-1', sku: 'SKU-1', quantity: 2, weight_grams: 1600,
  length_mm: 300, width_mm: 180, height_mm: 120, fragile: true, revision: 1,
}

test('shipment measurements multiply by quantity without claiming final parcels or carrier rates', () => {
  const summary = summarizeShipment([
    packageLine,
    { ...packageLine, variant_id: 'sample-2', sku: 'SKU-2', quantity: 3, weight_grams: 850, fragile: false },
  ])
  assert.equal(summary.physical_units, 5)
  assert.equal(summary.measured_weight_grams, 5750)
  assert.equal(summary.fragile_units, 2)
  assert.equal(summary.lines.length, 2)
  assert.equal(summary.final_parcel_count, null)
  assert.equal(summary.carrier_fee_toman, null)
})

test('maximum supported cart measurements remain exact in grams', () => {
  const summary = summarizeShipment(Array.from({ length: 30 }, (_, index) => ({
    ...packageLine, variant_id: String(index), quantity: 20, weight_grams: 100000,
  })))
  assert.equal(summary.physical_units, 600)
  assert.equal(summary.measured_weight_grams, 60000000)
})
