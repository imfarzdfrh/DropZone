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
  if (customer.email_verified) return { ok: true }
  const token = await sql.begin(async (tx) => {
    await limitAction(event, tx, customer.email, 'verify')
    // Match token issuance, login and reset lock ordering.
    await tx`SELECT id FROM commerce_customers WHERE id = ${customer.id}::uuid FOR UPDATE`
    const current = await requireCustomer(event, tx)
    if (current.id !== customer.id) throw createError({ statusCode: 401, statusMessage: 'Customer sign-in required' })
    if (current.email_verified) return null
    return issueActionToken(tx, current.id, 'verify')
  })
  if (!token) return { ok: true }
  try {
    await sendActionEmail(customer.email, 'verify', token)
  } catch {
    await expireActionToken(sql, token)
    throw createError({ statusCode: 503, statusMessage: 'Email temporarily unavailable' })
  }
  return { ok: true }
})
