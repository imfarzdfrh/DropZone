import { createError, defineEventHandler, readBody } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { authNoStore, requireAuthEnabled, requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { actionToken, hashedToken } from '../../../../../utils/customer-actions'
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const token = actionToken((await readBody(event))?.token)
  const sql = useCommerceDb()
  const success = await sql.begin(async (tx) => {
    const [owner] = await tx`SELECT customer_id::text AS customer_id
      FROM commerce_customer_action_tokens
      WHERE purpose = 'verify' AND token_hash = ${hashedToken(token)}
        AND consumed_at IS NULL AND expires_at > clock_timestamp()`
    if (!owner) return false
    const [customer] = await tx`SELECT id FROM commerce_customers
      WHERE id = ${String(owner.customer_id)}::uuid FOR UPDATE`
    if (!customer) return false
    const [credential] = await tx`SELECT customer_id FROM commerce_customer_credentials
      WHERE customer_id = ${String(owner.customer_id)}::uuid`
    if (!credential) return false
    // Revalidate the link after locking; concurrent issuance may have replaced it.
    const [t] = await tx`
      UPDATE commerce_customer_action_tokens SET consumed_at = clock_timestamp()
      WHERE purpose = 'verify' AND token_hash = ${hashedToken(token)}
        AND customer_id = ${String(owner.customer_id)}::uuid
        AND consumed_at IS NULL AND expires_at > clock_timestamp()
      RETURNING customer_id::text AS customer_id
    `
    if (!t) return false
    await tx`UPDATE commerce_customer_credentials SET email_verified_at = now()
      WHERE customer_id = ${String(t.customer_id)}::uuid AND email_verified_at IS NULL`
    return true
  })
  if (!success) throw createError({ statusCode: 400, statusMessage: 'Invalid or expired link' })
  return { ok: true }
})
