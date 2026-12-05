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
  assert.match(source, /pg_advisory_xact_lock\(hashtextextended\(\$\{email\}, 3205\)\)/)
})
test('email recovery throttling also serializes requests across IPs', () => {
  const source = read('server/utils/customer-actions.ts')
  assert.match(source, /pg_advisory_xact_lock\(hashtextextended\(\$\{email\}, 987433\)\)/)
})
test('no actual payments are enabled by auth', () => {
  const cart = read('server/utils/commerce-cart.ts')
  assert.match(cart, /can_checkout: false/)
})

test('one-time email verification and password reset fail closed', () => {
  const migration = read('server/db/migrations/006_customer_recovery.sql')
  const helper = read('server/utils/customer-actions.ts')
  const reset = read('server/api/v1/customer/auth/reset/complete.post.ts')
  const verify = read('server/api/v1/customer/auth/verify/complete.post.ts')
  assert.match(migration, /token_hash text NOT NULL UNIQUE/)
  assert.match(helper, /randomBytes\(32\)/)
  assert.match(read('server/utils/account-mail-config.ts'), /https:/)
  assert.match(helper, /requireMailReady\(\)/)
  assert.match(reset, /commerce_customer_sessions SET revoked_at = now/)
  assert.match(verify, /email_verified_at = now/)
  assert.doesNotMatch(helper, /console\.log\(.*token/)
})
