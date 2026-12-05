import { defineEventHandler,getRouterParam,readBody,setHeader } from 'h3'
import { requireAdmin,requireAdminOrigin } from '../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { refundSimulationInput,recordSimulatedRefund } from '../../../../../utils/payment-refunds'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  const input=refundSimulationInput(await readBody(event))
  const data=await useCommerceDb().begin(tx=>recordSimulatedRefund(tx,admin.id,id,input))
  return {data,sandbox_harness:true as const,amountUnit:'toman' as const,payment_verified:false as const}
})
