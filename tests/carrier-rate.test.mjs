import assert from 'node:assert/strict'
import test from 'node:test'
import { carrierRateCapabilities, validCarrierFee, validateManualCarrierRate } from '../server/utils/carrier-rate.ts'

const manual = {
  carrier_name: ' Carrier A ', service_name: ' Standard ',
  source_reference: ' REF-123 ', fee_toman: '25000', source_confirmed: true,
}

test('manual offer normalizes evidence without changing the amount or inventing a rate', () => {
  assert.deepEqual(validateManualCarrierRate(manual), {
    ok: true, offer: { carrier_name: 'Carrier A', service_name: 'Standard',
      source_reference: 'REF-123', fee_toman: '25000' },
  })
})

test('currency amount validation accepts only bounded integer toman strings', () => {
  for (const value of ['0', '1', '25000', '20000000']) assert.equal(validCarrierFee(value), true)
  for (const value of [0, 25000, '', '-1', '+2', '01', '1.5', '2e3', '20000001', ' 2000', '۲۵۰۰۰', null, undefined])
    assert.equal(validCarrierFee(value), false)
})

test('manual quote rejects missing evidence, unsupported source, and unknown fields', () => {
  for (const value of [null, [], {}, { ...manual, source_confirmed: false },
    { ...manual, source_reference: '  ' }, { ...manual, carrier_name: 'A' },
    { ...manual, service_name: 'a\nb' }, { ...manual, fee_toman: '1.5' },
    { ...manual, currency: 'IRR' }, { ...manual, provider_code: 'unknown' }])
    assert.equal(validateManualCarrierRate(value).ok, false)
})

test('unconfigured external services cannot be advertised as available', () => {
  assert.deepEqual(carrierRateCapabilities, {
    manual: true, automatic: false, booking: false, tracking: false,
    amount_unit: 'toman', currency: 'IRT',
  })
})
