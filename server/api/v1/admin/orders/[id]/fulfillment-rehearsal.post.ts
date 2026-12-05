import { defineEventHandler,getRouterParam,readBody,setHeader } from 'h3'
import { requireAdmin,requireAdminOrigin } from '../../../../../utils/admin-guard'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { rehearsalInput,recordRehearsalStep } from '../../../../../utils/fulfillment-rehearsal'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  const input=rehearsalInput(await readBody(event))
  return {data:await useCommerceDb().begin(tx=>recordRehearsalStep(tx,admin.id,id,input))}
})
