#!/usr/bin/env node
import assert from 'node:assert/strict'

const site = process.env.DROPZONE_URL || 'http://localhost:3000'
const base = new URL(site)

async function request(path, init = {}) {
  return fetch(new URL(path, base), { redirect: 'manual', ...init })
}

const session = await request('/api/v1/admin/auth/session')
assert.equal(session.status, 401, 'Anonymous session endpoint must reject clients')

const products = await request('/api/v1/admin/products')
assert.equal(products.status, 401, 'Anonymous admin product list must be private')

const write = await request('/api/v1/admin/brands', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ slug: 'smoke-test', name: 'Smoke' }),
})
assert.equal(write.status, 403, 'Writes without Origin header must fail')

const badLogin = await request('/api/v1/admin/auth/login', {
  method: 'POST',
  headers: { Origin: base.origin, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'nonexistent-smoke@example.invalid', password: 'not-a-real-password' }),
})
assert.equal(badLogin.status, 401, 'Invalid admin credentials must be rejected')

console.log('PASS: admin API requires auth, Origin checks enforced, invalid password rejected')
