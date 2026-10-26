import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
test('real identity is explicitly opt-in; demo never grants a server identity', () => {
  const account = read('app/composables/useAccount.ts')
  const config = read('nuxt.config.ts')
  assert.match(config, /customerAuthEnabled: false/)
  assert.ok(account.includes("if (isReal) throw new Error('Demo sessions cannot authenticate real accounts."))
  assert.match(account, /refreshSession/)
  assert.match(account, /submitCredentials/)
})
test('passwords are hashed, customer sessions revoke, origin is required', () => {
  const source = read('server/utils/customer-auth.ts')
  assert.match(source, /scrypt/)
  assert.match(source, /timingSafeEqual/)
  assert.match(source, /httpOnly: true/)
  assert.match(source, /sameSite: 'strict'/)
  assert.match(source, /revoked_at = now/)
  assert.match(source, /getHeader\(event, 'origin'\)/)
  assert.match(source, /customer_id IS NULL/)
})
test('no actual payments are enabled by auth', () => {
  const cart = read('server/utils/commerce-cart.ts')
  assert.match(cart, /can_checkout: false/)
})
