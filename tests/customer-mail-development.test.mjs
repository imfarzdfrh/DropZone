import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Evaluate only the dependency-free configuration guard, without network access.
const source = readFileSync(new URL('../server/utils/customer-actions.ts', import.meta.url), 'utf8')
const start = source.indexOf('export function mailReady()')
const end = source.indexOf('export function requireMailReady()', start)
assert.ok(start >= 0 && end > start)
const guard = source.slice(start, end).replace('export function', 'function')
const allowed = (nodeEnv, origin) => runInNewContext(
  guard + '\nmailReady()',
  { process: { env: {
    NODE_ENV: nodeEnv,
    DROPZONE_RESEND_API_KEY: 'test-key-not-real',
    DROPZONE_MAIL_FROM: 'onboarding@resend.dev',
    DROPZONE_ACCOUNT_ORIGIN: origin,
  } }, URL },
)

test('local loopback callback is allowed for Resend test messages in development', () => {
  assert.equal(allowed('development', 'http://localhost:3002'), true)
  assert.equal(allowed('development', 'http://127.0.0.1:3002'), true)
  assert.equal(allowed('development', 'http://[::1]:3002'), true)
})

test('HTTP callback stays forbidden outside loopback and in production', () => {
  for (const env of ['production', 'test', undefined]) {
    assert.equal(allowed(env, 'http://localhost:3002'), false)
  }
  for (const host of ['0.0.0.0', '192.168.1.10', 'example.com']) {
    assert.equal(allowed('development', 'http://' + host + ':3002'), false)
  }
})

test('real HTTPS origin remains allowed without weakening its exact-origin validation', () => {
  assert.equal(allowed('production', 'https://dropzone.ir'), true)
  assert.equal(allowed('production', 'https://mail.dropzone.ir'), true)
  assert.equal(allowed('production', 'https://dropzone.ir/path'), false)
  assert.equal(allowed('development', 'http://localhost:3002/path'), false)
  assert.equal(allowed('development', 'http://localhost:3002?token=123'), false)
  assert.equal(allowed('development', 'http://user:pass@localhost:3002'), false)
})
