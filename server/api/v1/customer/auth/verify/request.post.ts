import { createError, defineEventHandler } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { authNoStore, requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { expireActionToken, issueActionToken, limitAction, requireMailReady, sendActionEmail } from '../../../../../utils/customer-actions'

export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  requireMailReady()
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const [credential] = await sql`SELECT email_verified_at FROM commerce_customer_credentials
    WHERE customer_id = ${customer.id}::uuid`
  if (credential?.email_verified_at) return { ok: true }
  const token = await sql.begin(async (tx) => {
    await limitAction(event, tx, customer.email, 'verify')
    return issueActionToken(tx, customer.id, 'verify')
  })
  try {
    await sendActionEmail(customer.email, 'verify', token)
  } catch {
    await expireActionToken(sql, token)
    throw createError({ statusCode: 503, statusMessage: 'Email temporarily unavailable' })
  }
  return { ok: true }
})
