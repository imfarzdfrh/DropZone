import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { createError, getCookie, setCookie, deleteCookie, setHeader, getHeader, getRequestURL, getRequestIP, type H3Event } from 'h3'
import type postgres from 'postgres'
import { useCommerceDb } from './commerce-db'

type Sql = postgres.Sql | postgres.TransactionSql
const derive = (password: string, salt: Buffer): Promise<Buffer> => new Promise((resolve, reject) => {
  scryptCallback(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
    (error, buffer) => error ? reject(error) : resolve(buffer))
})
const COOKIE = 'dz_customer_session'
const CART_COOKIE = 'dz_commerce_cart'
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/
const DUMMY = 'scrypt$16384$8$1$0123456789abcdef0123456789abcdef0123456789abcdef$' + '0'.repeat(128)
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export function authEnabled() {
 return process.env.NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED === 'true' &&
   process.env.NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED === 'true'
}
export function requireAuthEnabled() {
 if (!authEnabled()) throw createError({ statusCode: 503, statusMessage: 'Customer authentication is disabled' })
}
export function authNoStore(event: H3Event) { setHeader(event, 'Cache-Control', 'private, no-store') }
export function requireCustomerOrigin(event: H3Event) {
 const origin = getHeader(event, 'origin')
 if (!origin || origin !== getRequestURL(event).origin ||
     getHeader(event, 'sec-fetch-site') === 'cross-site')
   throw createError({ statusCode: 403, statusMessage: 'Cross-origin customer action rejected' })
}
export function customerEmail(value: unknown) {
 const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
 if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
   throw createError({ statusCode: 400, statusMessage: 'Invalid account details' })
 return email
}
export function customerPassword(value: unknown) {
 if (typeof value !== 'string' || value.length < 12 || value.length > 128 ||
     Buffer.byteLength(value, 'utf8') > 256)
   throw createError({ statusCode: 400, statusMessage: 'Password must be 12–128 characters' })
 return value
}
export async function passwordHash(password: string): Promise<string> {
 const salt = randomBytes(24).toString('hex')
 const digest = await derive(password, Buffer.from(salt, 'hex'))
 return 'scrypt$16384$8$1$' + salt + '$' + digest.toString('hex')
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
 const [algo, n, r, p, salt, digest] = stored.split('$')
 const valid = algo === 'scrypt' && n === '16384' && r === '8' && p === '1' &&
   /^[a-f0-9]{48}$/.test(salt || '') && /^[a-f0-9]{128}$/.test(digest || '')
 const [, , , , useSalt, useDigest] = (valid ? stored : DUMMY).split('$')
 const derived = await derive(password, Buffer.from(useSalt!, 'hex'))
 return valid && timingSafeEqual(derived, Buffer.from(useDigest!, 'hex'))
}
export function peerHash(event: H3Event) {
 return hashToken(getRequestIP(event, { xForwardedFor: false }) || 'unknown')
}
export async function checkRateLimit(sql: Sql, kind: 'signup' | 'login', email: string, ipHash: string) {
 // Serialize attempts from the same peer in the transaction, to prevent concurrent bypass.
 await sql`SELECT pg_advisory_xact_lock(hashtextextended(${ipHash}, 3204))`
 // Serialize by email too: concurrent IPs must not bypass the per-email limit.
 await sql`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 3205))`
 const minutes = kind === 'signup' ? 60 : 15
 const [row] = await sql`
 SELECT (SELECT COUNT(*)::integer FROM commerce_customer_auth_attempts
   WHERE kind = ${kind} AND ip_hash = ${ipHash}
   AND created_at > now() - ${minutes} * interval '1 minute') AS ip_count,
 (SELECT COUNT(*)::integer FROM commerce_customer_auth_attempts
   WHERE kind = ${kind} AND email = ${email}
   AND created_at > now() - ${minutes} * interval '1 minute') AS email_count
 `
 if (Number(row?.ip_count) >= (kind === 'signup' ? 5 : 25) ||
     Number(row?.email_count) >= (kind === 'signup' ? 3 : 10))
   throw createError({ statusCode: 429, statusMessage: 'Too many attempts; try later' })
}
export async function recordAttempt(sql: Sql, kind: 'signup' | 'login', email: string, ipHash: string) {
 await sql`INSERT INTO commerce_customer_auth_attempts (kind,email,ip_hash)
 VALUES (${kind}, ${email}, ${ipHash})`
}
export async function startCustomerSession(event: H3Event, sql: postgres.TransactionSql, id: string) {
 const previous = getCookie(event, COOKIE)
 if (previous && TOKEN_RE.test(previous)) {
   await sql`UPDATE commerce_customer_sessions SET revoked_at = clock_timestamp()
     WHERE token_hash = ${hashToken(previous)} AND revoked_at IS NULL`
 }
 const token = randomBytes(32).toString('base64url')
 await sql`INSERT INTO commerce_customer_sessions (customer_id, token_hash, expires_at)
 VALUES (${id}::uuid,${hashToken(token)},clock_timestamp() + interval '7 days')`
 return token
}
export function setCustomerSessionCookie(event: H3Event, token: string) {
 setCookie(event, COOKIE, token, { path: '/', httpOnly: true, sameSite: 'strict',
   secure: process.env.NODE_ENV === 'production', maxAge: 7 * 86400 })
}
export async function currentCustomer(event: H3Event, sql: Sql) {
 if (!authEnabled()) return null
 const token = getCookie(event, COOKIE)
 if (!token || !TOKEN_RE.test(token)) return null
 const [u] = await sql`
 SELECT c.id::text AS id, c.email, c.full_name, c.phone, c.bio, c.created_at,
   (cc.email_verified_at IS NOT NULL) AS email_verified
 FROM commerce_customer_sessions s
 JOIN commerce_customers c ON c.id = s.customer_id
 JOIN commerce_customer_credentials cc ON cc.customer_id = c.id
 WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > clock_timestamp()
   AND s.revoked_at IS NULL LIMIT 1
 `
 return u ? {
   id: String(u.id), email: String(u.email), full_name: String(u.full_name || ''),
   phone: String(u.phone || ''), bio: String(u.bio || ''),
   created_at: String(u.created_at instanceof Date ? u.created_at.toISOString() : u.created_at),
   email_verified: Boolean(u.email_verified),
 } : null
}
export async function requireCustomer(event: H3Event, sql: Sql) {
 const result = await currentCustomer(event, sql)
 if (!result) throw createError({ statusCode: 401, statusMessage: 'Customer sign-in required' })
 return result
}
export async function revokeCustomer(event: H3Event) {
 const token = getCookie(event, COOKIE)
 if (token && TOKEN_RE.test(token)) {
   const sql = useCommerceDb()
   await sql`UPDATE commerce_customer_sessions SET revoked_at = now()
     WHERE token_hash = ${hashToken(token)} AND revoked_at IS NULL`
 }
 deleteCookie(event, COOKIE, { path: '/', httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' })
 deleteCookie(event, CART_COOKIE, { path: '/' })
}

/** Serialize cart ownership changes per customer; never expose customer carts by guest cookie. */
export async function attachGuestCart(event: H3Event, tx: Sql, customerId: string) {
 await tx`SELECT id FROM commerce_customers WHERE id = ${customerId}::uuid FOR UPDATE`
 const [owned] = await tx`SELECT id::text AS id FROM commerce_cart_sessions
    WHERE customer_id = ${customerId}::uuid FOR UPDATE`
 const token = getCookie(event, CART_COOKIE)
 const [guest] = token && TOKEN_RE.test(token)
   ? await tx`SELECT id::text AS id FROM commerce_cart_sessions
       WHERE token_hash = ${hashToken(token)} AND customer_id IS NULL
         AND expires_at > now() FOR UPDATE`
   : []
 if (owned && guest && owned.id !== guest.id) {
   // Clamp merged quantities to 20. Cart does NOT reserve stock or permit checkout.
   await tx`INSERT INTO commerce_cart_items (cart_id,variant_id,quantity)
     SELECT ${String(owned.id)}::uuid,variant_id,quantity FROM commerce_cart_items
     WHERE cart_id = ${String(guest.id)}::uuid
     ON CONFLICT (cart_id,variant_id) DO UPDATE
       SET quantity = LEAST(20,commerce_cart_items.quantity + EXCLUDED.quantity), updated_at = now()`
   await tx`DELETE FROM commerce_cart_sessions WHERE id = ${String(guest.id)}::uuid`
   deleteCookie(event, CART_COOKIE, { path: '/' })
 } else if (!owned && guest) {
   await tx`UPDATE commerce_cart_sessions SET customer_id = ${customerId}::uuid
     WHERE id = ${String(guest.id)}::uuid`
   deleteCookie(event, CART_COOKIE, { path: '/' })
 }
}
