import { defineEventHandler, setHeader } from 'h3'
import { requireAuthEnabled, requireCustomer } from '../../../../utils/customer-auth'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { findCustomerShipping, requireShippingQuotesEnabled } from '../../../../utils/checkout-shipping'

export default defineEventHandler(async event => {
  setHeader(event,'Cache-Control','private, no-store')
  requireShippingQuotesEnabled()
  requireAuthEnabled()
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  return {data:await findCustomerShipping(sql,customer.id),
    advisory_only:true as const,payment_enabled:false as const}
})
