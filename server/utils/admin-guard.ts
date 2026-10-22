import { createError, deleteCookie, getCookie, getHeader, getRequestIP, setCookie, type H3Event } from 'h3'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { useCommerceDb } from './commerce-db'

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

export function verifyAdminPassword(password: string, stored: string): boolean {
  const [algorithm, n, r, p, salt, digest] = stored.split('$')
  if (algorithm !== 'scrypt' || n !== String(PASSWORD_N) || r !== String(PASSWORD_R) || p !== String(PASSWORD_P)) return false
  if (!salt || !/^[a-f0-9]{48}$/.test(salt) || !digest || !/^[a-f0-9]{128}$/.test(digest)) return false
  const expected = Buffer.from(digest, 'hex')
  const actual = scryptSync(password, Buffer.from(salt, 'hex'), expected.length, {
    N: PASSWORD_N, r: PASSWORD_R, p: PASSWORD_P,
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
    expectedOrigin = new URL(allowed).origin
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Invalid admin origin configuration' })
  }
  const origin = getHeader(event, 'origin')
  if (!origin || origin !== expectedOrigin) {
    throw createError({ statusCode: 403, statusMessage: 'Cross-origin request rejected' })
  }
}

export function makeAdminSessionToken() {
  return randomBytes(32).toString('base64url')
}

export async function createAdminSession(event: H3Event, adminId: string) {
  const sql = useCommerceDb()
  const token = makeAdminSessionToken()
  await sql`
    INSERT INTO commerce_admin_sessions (admin_id, token_hash, expires_at)
    VALUES (${adminId}::uuid, ${hashToken(token)}, now() + interval '8 hours')
  `
  setCookie(event, COOKIE_NAME, token, {
    path: '/api/v1/admin',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: SESSION_HOURS * 3600,
  })
}

export function clearAdminSession(event: H3Event) {
  deleteCookie(event, COOKIE_NAME, { path: '/api/v1/admin' })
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
      AND s.expires_at > now()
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
