import { createError, defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../../../../utils/customer-auth'
import { useCommerceDb } from '../../../../../../utils/commerce-db'
import { acceptManualShippingQuote, requireShippingQuotesEnabled, shippingPrice, shippingUuid } from '../../../../../../utils/checkout-shipping'

export default defineEventHandler(async event => {
  setHeader(event,'Cache-Control','private, no-store')
  requireShippingQuotesEnabled()
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const id=shippingUuid(getRouterParam(event,'id'))
  const body:unknown=await readBody(event)
  if(!body||typeof body!=='object'||Array.isArray(body))
    throw createError({statusCode:400,statusMessage:'Expected quote acceptance'})
  const input=body as Record<string,unknown>
  if(Object.keys(input).some(k=>!['quote_id','expected_fee_toman'].includes(k)))
    throw createError({statusCode:400,statusMessage:'Unexpected quote confirmation field'})
  const quoteId=shippingUuid(input.quote_id)
  const expected=shippingPrice(input.expected_fee_toman)
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  const data=await sql.begin(tx=>acceptManualShippingQuote(tx,customer.id,id,quoteId,expected))
  return {data,advisory_only:true as const,payment_verified:false as const}
})
