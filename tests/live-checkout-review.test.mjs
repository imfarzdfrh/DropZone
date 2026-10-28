import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('real commerce checkout shows read-only server cart review, demo checkout unchanged', () => {
  const checkout = read('app/pages/checkout.vue')
  assert.match(checkout, /<CommerceCheckoutPreview v-if="api\.enabled"\s*\/>/)
  assert.match(checkout, /v-else-if="!cart\.initialized\.value"/)
  assert.match(checkout, /@submit\.prevent="review"/)
  assert.match(checkout, /Pay securely — coming soon/)
})

test('live preview reads server-owned prices/stock and cannot collect payment or contact data', () => {
  const view = read('app/components/commerce/CommerceCheckoutPreview.vue')
  assert.match(view, /useCommerceCart\(\)/)
  assert.match(view, /line\.line_total_toman/)
  assert.match(view, /data\?\.subtotal_toman/)
  assert.match(view, /line\.is_available/)
  assert.match(view, /cart\.error\.value/)
  assert.match(view, /await cart\.refresh\(\)/, 'Checkout must refresh server cart on each visit')
  assert.match(view, /v-if="checkingLatest"/, 'Old prices must be hidden during revalidation')
  assert.match(view, /!refreshedOnEntry/, 'Failed verification must hide stale totals')
  assert.match(view, /to="\/cart"/)
  assert.match(view, /type="button" class="dz-live-preview-disabled" disabled/)
  assert.doesNotMatch(view, /<form\b|<input\b|<textarea\b|@submit|useFetch|\.post\(|api\.fetch\(/i)
  assert.doesNotMatch(view, /checkout\.post|createOrder|chargeCustomer|payNow|paymentIntent/i)
})

test('real cart offers review without unlocking purchase and without a fake real wallet', () => {
  const cart = read('app/components/commerce/CommerceCart.vue')
  assert.match(cart, /to="\/checkout" class="dzcx-checkout dzcx-review-link"/)
  assert.match(cart, /account\.isReal \? '—' : \(demoBalance \?\? '—'\)/)
  assert.match(cart, /Checkout, payment and inventory reservation remain unavailable/)
  const dbCart = read('server/utils/commerce-cart.ts')
  assert.match(dbCart, /can_checkout: false as const/)
})
