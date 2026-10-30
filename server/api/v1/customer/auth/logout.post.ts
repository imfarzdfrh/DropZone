import { defineEventHandler } from 'h3'
import { authNoStore, requireAuthEnabled, requireCustomerOrigin, revokeCustomer } from '../../../../utils/customer-auth'
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  await revokeCustomer(event)
  return { ok: true }
})
