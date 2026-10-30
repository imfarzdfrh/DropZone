import { defineEventHandler, readBody } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { authNoStore, customerEmail, requireAuthEnabled, requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { expireActionToken, issueActionToken, limitAction, requireMailReady, sendActionEmail } from '../../../../../utils/customer-actions'
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  requireMailReady()
  const email = customerEmail((await readBody(event))?.email)
  const sql = useCommerceDb()
  const result = await sql.begin(async (tx) => {
    await limitAction(event, tx, email, 'reset')
    const [person] = await tx`SELECT c.id::text AS id FROM commerce_customers c
      JOIN commerce_customer_credentials cc ON cc.customer_id = c.id
      WHERE c.email = ${email} LIMIT 1`
    if (!person) return null
    const token = await issueActionToken(tx, String(person.id), 'reset')
    return { token }
  })
  if (result) {
    try { await sendActionEmail(email, 'reset', result.token) }
    catch {
      await expireActionToken(sql, result.token)
      // An unknown email must receive the same response.
    }
  }
  return { ok: true, message: 'If an account exists, a reset link will be emailed.' }
})
