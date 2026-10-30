import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('profile mutations require owned session and same origin', () => {
  const api = read('server/api/v1/customer/profile.patch.ts')
  assert.match(api, /requireAuthEnabled\(\)/)
  assert.match(api, /requireCustomerOrigin\(event\)/)
  assert.match(api, /requireCustomer\(event, sql\)/)
  assert.match(api, /WHERE id = \$\{owner\.id\}::uuid/)
  assert.match(api, /'bio,full_name,phone'/)
  assert.doesNotMatch(api, /SET\s+email\s*=/)
})

test('real profile writes are server-owned; demo writes remain separate', () => {
  const account = read('app/composables/useAccount.ts')
  assert.match(account, /async function updateRealProfile/)
  assert.match(account, /\/api\/v1\/customer\/profile/)
  assert.match(account, /if \(isReal\) throw new Error\('Profile editing is not yet connected/)
  const migration = read('server/db/migrations/007_customer_profile.sql')
  assert.match(migration, /ADD COLUMN IF NOT EXISTS bio/)
})
