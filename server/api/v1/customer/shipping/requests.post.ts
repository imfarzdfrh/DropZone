import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../../utils/customer-auth'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { requireShippingQuotesEnabled, requestManualShipping, shippingField, shippingKey } from '../../../../utils/checkout-shipping'

export default defineEventHandler(async event => {
  setHeader(event,'Cache-Control','private, no-store')
  requireShippingQuotesEnabled()
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const body:unknown=await readBody(event)
  if(!body || typeof body!=='object' || Array.isArray(body))
    throw createError({statusCode:400,statusMessage:'Expected destination'})
  const input=body as Record<string,unknown>
  if(Object.keys(input).some(k=>!['request_key','province','city'].includes(k)))
    throw createError({statusCode:400,statusMessage:'Unexpected destination fields'})
  const key=shippingKey(input.request_key)
  const province=shippingField(input.province,'province',2,80)
  const city=shippingField(input.city,'city',2,80)
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  if(!customer.email_verified)
    throw createError({statusCode:409,statusMessage:'Verified customer email is required'})
  const data=await sql.begin(tx=>requestManualShipping(tx,customer.id,key,province,city))
  return {data,advisory_only:true as const,amountUnit:'toman' as const}
})
