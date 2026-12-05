import { createError, defineEventHandler, readBody } from 'h3'
import { useCommerceDb } from '../../../../utils/commerce-db'
import {
  attachGuestCart, authNoStore, checkRateLimit, customerEmail, peerHash,
  recordAttempt, requireAuthEnabled, requireCustomerOrigin, setCustomerSessionCookie, startCustomerSession,
  verifyPassword,
} from '../../../../utils/customer-auth'
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const body = await readBody(event)
  const email = customerEmail(body?.email)
  const pass = typeof body?.password === 'string' && body.password.length <= 128 &&
    Buffer.byteLength(body.password, 'utf8') <= 256 ? body.password : ''
  const sql = useCommerceDb()
  const ip = peerHash(event)
  const result = await sql.begin(async (tx) => {
    await checkRateLimit(tx, 'login', email, ip)
    // Serialize password verification and session issuance with password reset.
    // Read credentials only after acquiring the customer lock (a fresh snapshot).
    await tx`SELECT id FROM commerce_customers WHERE email = ${email} FOR UPDATE`
    const [user] = await tx`
      SELECT c.id::text AS id, c.email, c.full_name, c.phone, c.bio, c.created_at,
        cc.password_hash, (cc.email_verified_at IS NOT NULL) AS email_verified
      FROM commerce_customers c JOIN commerce_customer_credentials cc ON cc.customer_id = c.id
      WHERE c.email = ${email} LIMIT 1
    `
    const ok = await verifyPassword(pass, String(user?.password_hash || ''))
    if (!user || !ok) {
      await recordAttempt(tx, 'login', email, ip)
      return { rejected: true as const }
    }
    await attachGuestCart(event, tx, String(user.id))
    const token = await startCustomerSession(event, tx, String(user.id))
    return { rejected: false as const, token, data: {
      id: String(user.id), email: String(user.email), full_name: String(user.full_name || ''),
      phone: String(user.phone || ''), bio: String(user.bio || ''),
      created_at: (user.created_at as Date).toISOString(), email_verified: Boolean(user.email_verified),
    } }
  })
  if (result.rejected) throw createError({ statusCode: 401, statusMessage: 'Invalid credentials' })
  setCustomerSessionCookie(event, result.token)
  return { data: result.data }
})
