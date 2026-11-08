import { createError, defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../../utils/commerce-db'
import { issueManualShippingQuote, requireShippingQuotesEnabled, shippingField, shippingPrice, shippingUuid } from '../../../../../../utils/checkout-shipping'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireShippingQuotesEnabled()
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=shippingUuid(getRouterParam(event,'id'))
  const body:unknown=await readBody(event)
  if(!body||typeof body!=='object'||Array.isArray(body))
    throw createError({statusCode:400,statusMessage:'Expected verified carrier quote'})
  const input=body as Record<string,unknown>
  if(Object.keys(input).some(k=>![
    'carrier_name','service_name','source_reference','fee_toman','source_confirmed'
  ].includes(k))) throw createError({statusCode:400,statusMessage:'Unexpected carrier quote field'})
  if(input.source_confirmed!==true)
    throw createError({statusCode:400,statusMessage:'Human confirmation of an external rate is required'})
  const carrier=shippingField(input.carrier_name,'carrier',2,100)
  const service=shippingField(input.service_name,'service',2,100)
  const reference=shippingField(input.source_reference,'quote evidence reference',3,200)
  const fee=shippingPrice(input.fee_toman)
  const data=await useCommerceDb().begin(tx=>issueManualShippingQuote(
    tx,id,admin.id,carrier,service,reference,fee
  ))
  return {data,advisory_only:true as const,payment_enabled:false as const}
})
