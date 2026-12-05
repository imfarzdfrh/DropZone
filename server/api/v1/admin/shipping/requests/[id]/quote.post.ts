import { createError, defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../../utils/commerce-db'
import { issueManualShippingQuote, requireShippingQuotesEnabled, shippingUuid } from '../../../../../../utils/checkout-shipping'

import { validateManualCarrierRate } from '../../../../../../utils/carrier-rate'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireShippingQuotesEnabled()
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=shippingUuid(getRouterParam(event,'id'))
  const rate=validateManualCarrierRate(await readBody(event))
  if(!rate.ok) throw createError({statusCode:400,statusMessage:rate.reason})
  const offer=rate.offer
  const data=await useCommerceDb().begin(tx=>issueManualShippingQuote(
    tx,id,admin.id,offer.carrier_name,offer.service_name,offer.source_reference,offer.fee_toman
  ))
  return {data,advisory_only:true as const,payment_enabled:false as const}
})
