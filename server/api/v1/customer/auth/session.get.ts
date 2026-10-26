import { defineEventHandler } from 'h3'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { authNoStore, requireAuthEnabled, requireCustomer } from '../../../../utils/customer-auth'
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  return { data: await requireCustomer(event, useCommerceDb()) }
})
