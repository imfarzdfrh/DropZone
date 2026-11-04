import { createHash, randomBytes } from 'node:crypto'
import { createError, type H3Event } from 'h3'
import type postgres from 'postgres'
import { peerHash } from './customer-auth'

type Sql = postgres.Sql | postgres.TransactionSql
export type Action = 'verify' | 'reset'
const sha = (token: string) => createHash('sha256').update(token).digest('hex')
const TOKEN_RE = /^[a-zA-Z0-9_-]{43}$/

export function actionToken(value: unknown) {
  if (typeof value !== 'string' || !TOKEN_RE.test(value))
    throw createError({ statusCode: 400, statusMessage: 'Invalid or expired link' })
  return value
}
export function hashedToken(token: string) { return sha(token) }

export function mailReady() {
  const key = process.env.DROPZONE_RESEND_API_KEY || ''
  const sender = process.env.DROPZONE_MAIL_FROM || ''
  const origin = process.env.DROPZONE_ACCOUNT_ORIGIN || ''
  if (!key || !sender || !origin || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender)) return false
  try {
    const u = new URL(origin)
    return u.origin === origin && !u.username && !u.password &&
      (u.protocol === 'https:' ||
        (process.env.NODE_ENV === 'development' && u.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)))
  } catch { return false }
}
export function requireMailReady() {
  if (!mailReady()) throw createError({
    statusCode: 503, statusMessage: 'Account email delivery has not been configured',
  })
}
export async function sendActionEmail(email: string, purpose: Action, token: string) {
  requireMailReady()
  const origin = process.env.DROPZONE_ACCOUNT_ORIGIN!
  // Fragment keeps the token out of access logs, browser Referer and GET requests.
  const target = purpose === 'verify' ? '/verify-email' : '/reset-password'
  const url = origin + target + '#token=' + encodeURIComponent(token)
  const subject = purpose === 'verify' ? 'Verify your DropZone email' : 'Reset your DropZone password'
  const description = purpose === 'verify'
    ? 'Confirm ownership of this email address.'
    : 'Use this one-time link to choose a new password.'
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.DROPZONE_RESEND_API_KEY!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.DROPZONE_MAIL_FROM!,
      to: [email], subject,
      text: description + '\n\n' + url + '\n\nIf you did not request this, ignore this message.',
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    // Deliberately do not forward provider errors or log credentials/tokens.
    throw new Error('Account email delivery unavailable')
  }
}
/** One live token per account/purpose, old links invalidated before issuance. */
export async function issueActionToken(sql: Sql, customerId: string, purpose: Action) {
  await sql`SELECT id FROM commerce_customers WHERE id = ${customerId}::uuid FOR UPDATE`
  await sql`DELETE FROM commerce_customer_action_tokens
    WHERE customer_id = ${customerId}::uuid AND purpose = ${purpose}`
  const raw = randomBytes(32).toString('base64url')
  const expires = purpose === 'reset' ? 15 : 24 * 60
  await sql`INSERT INTO commerce_customer_action_tokens
    (customer_id, purpose, token_hash, expires_at)
    VALUES (${customerId}::uuid,${purpose},${sha(raw)},now() + ${expires} * interval '1 minute')`
  return raw
}
export async function expireActionToken(sql: Sql, token: string) {
  await sql`DELETE FROM commerce_customer_action_tokens WHERE token_hash = ${sha(token)}`
}
export async function limitAction(event: H3Event, sql: Sql, email: string, purpose: Action) {
  const ipHash = peerHash(event)
  await sql`SELECT pg_advisory_xact_lock(hashtextextended(${ipHash}, 987432))`
  // Serialize by email too: token requests from multiple IPs share one allowance.
  await sql`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 987433))`
  const [rate] = await sql`
    SELECT
     (SELECT COUNT(*)::integer FROM commerce_customer_action_attempts
       WHERE ip_hash = ${ipHash} AND purpose = ${purpose}
         AND created_at > now() - interval '1 hour') AS ip_count,
     (SELECT COUNT(*)::integer FROM commerce_customer_action_attempts
       WHERE email = ${email} AND purpose = ${purpose}
         AND created_at > now() - interval '1 hour') AS email_count
  `
  if (Number(rate?.ip_count) >= 10 || Number(rate?.email_count) >= 3)
    throw createError({ statusCode: 429, statusMessage: 'Too many requests; try later' })
  await sql`INSERT INTO commerce_customer_action_attempts (purpose,email,ip_hash)
    VALUES (${purpose},${email},${ipHash})`
}
