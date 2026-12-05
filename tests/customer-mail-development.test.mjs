import test from 'node:test'
import assert from 'node:assert/strict'
import { isAccountMailConfigured } from '../server/utils/account-mail-config.ts'

// Exercise the same configuration function used by the API and preflight.
const allowed = (nodeEnv, origin, overrides = {}) => isAccountMailConfigured({
  NODE_ENV: nodeEnv,
  DROPZONE_RESEND_API_KEY: 'test-key-not-real',
  DROPZONE_MAIL_FROM: 'onboarding@resend.dev',
  DROPZONE_ACCOUNT_ORIGIN: origin,
  ...overrides,
})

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

test('invalid sender, missing key and malformed HTTPS origins fail closed', () => {
  assert.equal(allowed('production', 'https://dropzone.ir', { DROPZONE_RESEND_API_KEY: '' }), false)
  assert.equal(allowed('production', 'https://dropzone.ir', { DROPZONE_MAIL_FROM: 'not-an-email' }), false)
  for (const origin of ['https://dropzone.ir?x=1', 'https://dropzone.ir#token', 'https://user:pass@dropzone.ir', 'https://dropzone.ir/', 'https://']) {
    assert.equal(allowed('production', origin), false)
  }
})
