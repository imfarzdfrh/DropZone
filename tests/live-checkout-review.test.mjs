import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('sandbox checkout is explicit opt-in; normal commerce remains read-only', () => {
  const checkout = read('app/pages/checkout.vue')
  assert.match(checkout, /sandboxCheckoutEnabled/)
  assert.match(checkout, /<CommerceCheckoutFlow v-if="api\.enabled && sandboxCheckoutEnabled"\s*\/>/)
  assert.match(checkout, /<CommerceCheckoutPreview v-else-if="api\.enabled"\s*\/>/)
  assert.match(checkout, /v-else-if="!cart\.initialized\.value"/)
  assert.match(checkout, /@submit\.prevent="review"/)
  assert.match(checkout, /Pay securely — coming soon/)
  const config = read('nuxt.config.ts')
  assert.match(config, /sandboxCheckoutEnabled: process\.env\.NUXT_PUBLIC_SANDBOX_CHECKOUT_ENABLED === 'true'/)
})

test('sandbox checkout validates and snapshots delivery data without enabling real payment', () => {
  const flow = read('app/components/commerce/CommerceCheckoutFlow.vue')
  assert.match(flow, /await cart\.refresh\(\)/)
  assert.match(flow, /shipping_address: shippingAddress\.value/)
  assert.match(flow, /api\.endpoint\('\/api\/v1\/sandbox\/orders'\)/)
  assert.match(flow, /No real payment/)
  assert.match(flow, /Pending shipping quote/)
  assert.match(flow, /paymentMethod\.value === 'sandbox'/)
  assert.doesNotMatch(flow, /chargeCustomer|paymentIntent|checkout\.post/i)
  const confirmation = read('app/pages/checkout/confirmation/[id].vue')
  assert.match(confirmation, /api\.endpoint\('\/api\/v1\/sandbox\/orders\//)
  assert.match(confirmation, /outcome: 'cancel'/)
  assert.match(confirmation, /payment_verified: false/)
  const sandbox = read('server/utils/sandbox-order.ts')
  assert.match(sandbox, /dropzone_ci.*dropzone_sandbox/)
  assert.match(sandbox, /shipping quote must be finalized before simulated payment/i)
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

test('sandbox checkout retries reuse one idempotency key for an unchanged purchase intent', () => {
  const flow = read('app/components/commerce/CommerceCheckoutFlow.vue')
  assert.match(flow, /const idempotencyKey = ref\(''\)/)
  assert.match(flow, /const checkoutIntent = computed\(/)
  assert.match(flow, /watch\(checkoutIntent, \(\) => \{ idempotencyKey\.value = '' \}\)/)
  assert.match(flow, /idempotency_key: checkoutIdempotencyKey\(\)/)
  assert.doesNotMatch(flow, /idempotency_key: 'dz-stage10-' \+ crypto\.randomUUID\(\)/)
})

test('cart requests serialize and a failed revalidation never renders stale cart data', () => {
  const cart = read('app/composables/useCommerceCart.ts')
  assert.match(cart, /while \(busy\.value\)/)
  assert.match(cart, /cart\.value = null/)
  assert.match(cart, /initialized\.value = false/)
  assert.ok(cart.includes('if (requestRevision === revision.value && (status === 404 || status === 409)) await refresh()'))
  const view = read('app/components/commerce/CommerceCart.vue')
  assert.ok(view.includes('cart.initialized.value && !!cart.cart.value'))
  assert.match(cart, /function invalidate\(\)/)
  assert.match(cart, /const intentRevision = revision\.value/)
  assert.match(cart, /if \(identityChanging\.value \|\| intentRevision !== revision\.value\)/)
  const account = read('app/composables/useAccount.ts')
  assert.match(account, /cart\.invalidate\(\)/)
})

test('deal cards add the exact SKU whose discount and price they advertise', () => {
  const deal = read('app/components/commerce/CommerceDealCard.vue')
  assert.match(deal, /commerceCart\.add\(props\.product\.variant_id\)/)
  assert.doesNotMatch(deal, /available\.sort/)
})

test('demo catalog and setup builder cannot silently write to the legacy cart in live mode', () => {
  const card = read('app/components/ProductCard.vue')
  assert.match(card, /liveCommerceEnabled/)
  assert.match(card, /:disabled="liveCommerceEnabled"/)
  const builder = read('app/pages/setup-builder.vue')
  assert.match(builder, /liveCommerceEnabled \? !liveReady.length \|\| compatibility.verdict === 'incompatible' : !readyToCart.length/)
  assert.match(builder, /await liveCart.add\(part.catalogVariantId\)/)
  assert.match(builder, /if \(liveCommerceEnabled\) \{/)
  assert.match(builder, /'\/api\/v1\/setup\/parts'/)
  assert.match(builder, /liveCommerceEnabled \? \(liveResponse.value\?\.data \?\? \[\]\) : setupParts/,
    'Live unavailable/empty inventory must never be replaced with illustrative demo stock')
  const wishlist = read('app/pages/account/wishlist.vue')
  assert.match(wishlist, /visibleSavedItems = computed\(\(\) => commerceEnabled \? \[\] : savedItems\.value\)/)
  assert.match(wishlist, /cheapestAvailableVariant\(detail\.data\.variants\)/)
  assert.match(wishlist, /await commerceCart\.add\(variant\.id\)/)
})
