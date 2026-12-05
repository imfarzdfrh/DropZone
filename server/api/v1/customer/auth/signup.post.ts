import { createError, defineEventHandler, readBody } from 'h3'
import { useCommerceDb } from '../../../../utils/commerce-db'
import {
  attachGuestCart, authNoStore, checkRateLimit, customerEmail, customerPassword,
  passwordHash, peerHash, recordAttempt, requireAuthEnabled, requireCustomerOrigin,
  setCustomerSessionCookie, startCustomerSession,
} from '../../../../utils/customer-auth'
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const body = await readBody(event)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  if (name.length < 2 || name.length > 80) throw createError({ statusCode: 400, statusMessage: 'Invalid display name' })
  const email = customerEmail(body?.email)
  const password = customerPassword(body?.password)
  const sql = useCommerceDb()
  const ip = peerHash(event)
  const result = await sql.begin(async (tx) => {
    await checkRateLimit(tx, 'signup', email, ip)
    await recordAttempt(tx, 'signup', email, ip)
    const [existing] = await tx`SELECT id FROM commerce_customers WHERE email = ${email}`
    if (existing) return { conflict: true as const }
    // Rate-limit before CPU-intensive password hashing.
    const hash = await passwordHash(password)
    const [customer] = await tx`
      INSERT INTO commerce_customers (full_name, email)
      VALUES (${name}, ${email})
      RETURNING id::text AS id, email, full_name, created_at
    `
    await tx`INSERT INTO commerce_customer_credentials (customer_id,password_hash)
      VALUES (${String(customer!.id)}::uuid,${hash})`
    await attachGuestCart(event, tx, String(customer!.id))
    const token = await startCustomerSession(event, tx, String(customer!.id))
    return { conflict: false as const, token, data: {
      id: String(customer!.id), email, full_name: name, phone: '', bio: '',
      created_at: (customer!.created_at as Date).toISOString(), email_verified: false,
    } }
  }).catch((error: unknown) => {
    if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
      throw createError({ statusCode: 409, statusMessage: 'Account cannot be created with this email' })
    }
    throw error
  })
  if (result.conflict) throw createError({ statusCode: 409, statusMessage: 'Account cannot be created with this email' })
  setCustomerSessionCookie(event, result.token)
  return { data: result.data }
})
