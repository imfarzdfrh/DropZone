import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cartDiscountToman } from '../app/utils/commerce.ts'
import { normalizeDeliveryAddress, validDeliveryAddress } from '../app/utils/checkoutAddress.ts'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('cart and checkout preview share exact integer discount totals', () => {
  assert.equal(cartDiscountToman([]), '0')
  assert.equal(cartDiscountToman([
    { regular_price_toman: '9007199254740993000', unit_price_toman: '9007199254740992999', quantity: 3 },
    { regular_price_toman: '1200', unit_price_toman: '1000', quantity: 2 },
    { regular_price_toman: '900', unit_price_toman: '1000', quantity: 4 },
  ]), '403')
  assert.match(read('app/components/commerce/CommerceCart.vue'), /cartDiscountToman\(lines\.value\)/)
  assert.match(read('app/components/commerce/CommerceCheckoutPreview.vue'), /cartDiscountToman\(items\.value\)/)
})

test('cart row delegates quantity changes while retaining stock and busy guards', () => {
  const parent = read('app/components/commerce/CommerceCart.vue')
  const row = read('app/components/commerce/CommerceCartItem.vue')
  assert.match(parent, /<CommerceCartItem[\s\S]*?@quantity="quantity"/)
  assert.match(parent, /await cart\.setQuantity\(variantId, next\)/)
  assert.match(row, /busy \|\| line\.quantity <= 1/)
  assert.match(row, /busy \|\| !line\.is_available \|\| line\.quantity >= 20 \|\| line\.quantity >= line\.available_units/)
  assert.match(row, /emit\('quantity', line\.variant_id, 0\)/)
  assert.doesNotMatch(row, /useCommerceCart\(|api\.fetch\(/)
})

const address = {
  recipient_name: ' Test Customer ', phone: ' +۹۸ (۹۱۲) ٣٤٥-٦٧٨٩ ',
  province: ' Tehran ', city: ' Tehran ', address: ' Sample street 123 ',
  postal_code: '۱۲٣٤٥-۶۷۸۹۰', delivery_note: ' ',
}

test('sandbox delivery normalization retains exact fields and optional nulls', () => {
  const normalized = normalizeDeliveryAddress(address)
  assert.deepEqual(normalized, {
    recipient_name: 'Test Customer', phone: '+989123456789',
    province: 'Tehran', city: 'Tehran', address: 'Sample street 123',
    postal_code: '1234567890', delivery_note: null,
  })
  assert.equal(validDeliveryAddress(normalized), true)
  assert.equal(validDeliveryAddress(normalizeDeliveryAddress({ ...address, postal_code: '' })), true)
  for (const patch of [{ phone: '123' }, { postal_code: '12' }, { address: 'short' }, { recipient_name: ' ' }]) {
    assert.equal(validDeliveryAddress(normalizeDeliveryAddress({ ...address, ...patch })), false)
  }
  const flow = read('app/components/commerce/CommerceCheckoutFlow.vue')
  assert.match(flow, /needsDelivery\.value \? normalizedAddress\.value : null/)
  assert.match(flow, /needsDelivery\.value && !addressValid\.value/)
  assert.match(flow, /shipping_address: shippingAddress\.value/)
  assert.match(flow, /paymentMethod\.value === 'sandbox'/)
})
