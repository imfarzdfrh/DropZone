import test from 'node:test'
import assert from 'node:assert/strict'
import { priceFromPercent, percentFromPrice } from '../app/utils/discountEditor.ts'
test('8% discount on 12,500,000 is 11,500,000 Toman with exact integer math', () => {
  assert.equal(priceFromPercent('12500000', 8), '11500000')
  assert.equal(percentFromPrice('12500000', '11500000'), 8)
})
test('invalid discount, zero price, and non-integer inputs never calculate sale', () => {
  for (const percent of [-1, 0, 100, 102, 2.4, NaN]) assert.equal(priceFromPercent('12500000', percent), null)
  assert.equal(priceFromPercent('0', 8), null)
  assert.equal(priceFromPercent('12,500', 8), null)
})
