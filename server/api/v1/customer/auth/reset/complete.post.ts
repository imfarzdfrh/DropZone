import { createError, defineEventHandler, readBody, deleteCookie } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { authNoStore, customerPassword, passwordHash, requireAuthEnabled, requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { actionToken, hashedToken } from '../../../../../utils/customer-actions'
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const body = await readBody(event)
  const token = actionToken(body?.token)
  const pass = customerPassword(body?.password)
  const sql = useCommerceDb()
  // Check token validity first, before an expensive password derivation.
  const [existing] = await sql`SELECT customer_id::text AS customer_id FROM commerce_customer_action_tokens WHERE purpose = 'reset'
     AND token_hash = ${hashedToken(token)} AND consumed_at IS NULL AND expires_at > now()`
  if (!existing) throw createError({ statusCode: 400, statusMessage: 'Invalid or expired link' })
  const hash = await passwordHash(pass)
  const success = await sql.begin(async (tx) => {
    // Match login and token issuance lock order: customer first, then token.
    // Revalidate after the lock because the token may have expired or been replaced.
    const [customer] = await tx`SELECT id FROM commerce_customers
      WHERE id = ${String(existing.customer_id)}::uuid FOR UPDATE`
    if (!customer) return false
    const [t] = await tx`UPDATE commerce_customer_action_tokens SET consumed_at = now()
      WHERE purpose = 'reset' AND token_hash = ${hashedToken(token)}
        AND customer_id = ${String(existing.customer_id)}::uuid
        AND consumed_at IS NULL AND expires_at > now()
      RETURNING customer_id::text AS customer_id`
    if (!t) return false
    const id = String(t.customer_id)
    await tx`UPDATE commerce_customer_credentials SET password_hash = ${hash}
      WHERE customer_id = ${id}::uuid`
    await tx`UPDATE commerce_customer_sessions SET revoked_at = now()
      WHERE customer_id = ${id}::uuid AND revoked_at IS NULL`
    await tx`DELETE FROM commerce_customer_action_tokens
      WHERE customer_id = ${id}::uuid AND purpose = 'reset'`
    return true
  })
  if (!success) throw createError({ statusCode: 400, statusMessage: 'Invalid or expired link' })
  deleteCookie(event, 'dz_customer_session', { path: '/' })
  deleteCookie(event, 'dz_commerce_cart', { path: '/' })
  return { ok: true }
})
