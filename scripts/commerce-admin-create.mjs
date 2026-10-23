#!/usr/bin/env node
// One-time CLI bootstrap. Never hardcode a default password or expose this as an API.
import postgres from 'postgres'
import { randomBytes, scryptSync } from 'node:crypto'

const email = (process.env.DROPZONE_ADMIN_EMAIL || '').trim().toLowerCase()
const name = (process.env.DROPZONE_ADMIN_NAME || 'Store administrator').trim()
const password = process.env.DROPZONE_ADMIN_PASSWORD || ''
const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || password.length < 12 || password.length > 200) {
  console.error('Set DATABASE_URL, DROPZONE_ADMIN_EMAIL, DROPZONE_ADMIN_PASSWORD (12–200 characters).')
  process.exit(1)
}

const salt = randomBytes(24).toString('hex')
const hash = scryptSync(password, Buffer.from(salt, 'hex'), 64, { N: 16384, r: 8, p: 1 }).toString('hex')
const hashString = `scrypt$16384$8$1$${salt}$${hash}`
const sql = postgres(databaseUrl, { max: 1, connect_timeout: 5, prepare: false })

try {
  const result = await sql`
    INSERT INTO commerce_admins (email, name, password_hash)
    VALUES (${email}, ${name}, ${hashString})
    ON CONFLICT (email) DO NOTHING
    RETURNING id::text AS id
  `
  if (!result.length) {
    console.error('Admin already exists. No password was changed.')
    process.exitCode = 1
  } else {
    console.log(`Admin account created: ${email}`)
  }
} finally {
  await sql.end()
}
