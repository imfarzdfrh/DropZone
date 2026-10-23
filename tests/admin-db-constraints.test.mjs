import test from 'node:test'
import assert from 'node:assert/strict'
import { adminCheckMessage, dbError } from '../server/utils/admin-validation.ts'

test('discount database checks become an actionable admin message', () => {
  assert.match(adminCheckMessage('commerce_product_variants_sale_price_toman_check'), /Discounted price/)
})
test('unknown database check names are reported safely without query or row values', () => {
  assert.equal(adminCheckMessage('legacy_monitor_stock_check'), 'Database rule failed: legacy_monitor_stock_check')
  assert.doesNotMatch(adminCheckMessage('private info with spaces'), /private info/)
})
test('PostgreSQL check violations are not incorrectly described as outages', () => {
  assert.throws(() => dbError({
    code: '23514',
    constraint_name: 'commerce_product_variants_sale_price_toman_check',
    table_name: 'commerce_product_variants',
  }), (error) => error.statusCode === 422 && /Discounted price/.test(error.statusMessage))
})
