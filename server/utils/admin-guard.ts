import { createError, deleteCookie, getCookie, getHeader, getRequestIP, setCookie, type H3Event } from 'h3'
import { createHash, randomBytes, scryptSync, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { useCommerceDb } from './commerce-db'
import type postgres from 'postgres'

const COOKIE_NAME = 'dz_admin_session'
const SESSION_HOURS = 8
const PASSWORD_N = 16384
const PASSWORD_R = 8
const PASSWORD_P = 1

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function hashAdminPassword(password: string): string {
  const salt = randomBytes(24).toString('hex')
  const digest = scryptSync(password, Buffer.from(salt, 'hex'), 64, {
    N: PASSWORD_N, r: PASSWORD_R, p: PASSWORD_P,
  }).toString('hex')
  return `scrypt$${PASSWORD_N}$${PASSWORD_R}$${PASSWORD_P}$${salt}$${digest}`
}

export async function verifyAdminPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, n, r, p, salt, digest] = stored.split('$')
  if (algorithm !== 'scrypt' || n !== String(PASSWORD_N) || r !== String(PASSWORD_R) || p !== String(PASSWORD_P)) return false
  if (!salt || !/^[a-f0-9]{48}$/.test(salt) || !digest || !/^[a-f0-9]{128}$/.test(digest)) return false
  const expected = Buffer.from(digest, 'hex')
  const actual = await new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, Buffer.from(salt, 'hex'), expected.length, {
      N: PASSWORD_N, r: PASSWORD_R, p: PASSWORD_P, maxmem: 64 * 1024 * 1024,
    }, (error, value) => error ? reject(error) : resolve(value))
  })
  return timingSafeEqual(actual, expected)
}

export function requireAdminOrigin(event: H3Event) {
  const allowed = process.env.DROPZONE_ADMIN_ORIGIN
  if (!allowed) {
    throw createError({ statusCode: 503, statusMessage: 'Admin origin not configured' })
  }
  let expectedOrigin: string
  try {
    const parsed = new URL(allowed)
    if (parsed.origin !== allowed || (parsed.protocol !== 'https:' &&
      !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)))) {
      throw new Error('Expected exact HTTPS origin or local HTTP origin')
    }
    expectedOrigin = parsed.origin
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Invalid admin origin configuration' })
  }
  const origin = getHeader(event, 'origin')
  if (!origin || origin !== expectedOrigin || getHeader(event, 'sec-fetch-site') === 'cross-site') {
    throw createError({ statusCode: 403, statusMessage: 'Cross-origin request rejected' })
  }
}

export function makeAdminSessionToken() {
  return randomBytes(32).toString('base64url')
}

export async function createAdminSession(event: H3Event, sql: postgres.TransactionSql, adminId: string) {
  const previous = getCookie(event, COOKIE_NAME)
  if (previous && /^[A-Za-z0-9_-]{43}$/.test(previous)) {
    await sql`UPDATE commerce_admin_sessions SET revoked_at = clock_timestamp()
      WHERE token_hash = ${hashToken(previous)} AND revoked_at IS NULL`
  }
  const token = makeAdminSessionToken()
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id, token_hash, expires_at)
    VALUES (${adminId}::uuid, ${hashToken(token)}, clock_timestamp() + interval '8 hours')
  `
  return token
}

export function setAdminSessionCookie(event: H3Event, token: string) {
  setCookie(event, COOKIE_NAME, token, {
    path: '/api/v1/admin',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: SESSION_HOURS * 3600,
  })
}

export function clearAdminSession(event: H3Event) {
  deleteCookie(event, COOKIE_NAME, { path: '/api/v1/admin', httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' })
}

export async function revokeAdminSession(event: H3Event) {
  const token = getCookie(event, COOKIE_NAME)
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
    const sql = useCommerceDb()
    await sql`
      UPDATE commerce_admin_sessions
      SET revoked_at = now()
      WHERE token_hash = ${hashToken(token)} AND revoked_at IS NULL
    `
  }
  clearAdminSession(event)
}

export async function requireAdmin(event: H3Event) {
  const token = getCookie(event, COOKIE_NAME)
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw createError({ statusCode: 401, statusMessage: 'Admin sign-in required' })
  }
  const sql = useCommerceDb()
  const admins = await sql`
    SELECT a.id::text AS id, a.email, a.name
    FROM commerce_admin_sessions s
    JOIN commerce_admins a ON a.id = s.admin_id
    WHERE s.token_hash = ${hashToken(token)}
      AND s.revoked_at IS NULL
      AND s.expires_at > clock_timestamp()
      AND a.is_active = true
    LIMIT 1
  `
  const admin = admins[0]
  if (!admin) throw createError({ statusCode: 401, statusMessage: 'Admin session expired' })
  return admin as { id: string, email: string, name: string }
}

export function adminRequestIpHash(event: H3Event) {
  // Use the socket peer IP, not an untrusted X-Forwarded-For header.
  const ip = getRequestIP(event, { xForwardedFor: false }) || 'unavailable'
  return hashToken(ip)
}
