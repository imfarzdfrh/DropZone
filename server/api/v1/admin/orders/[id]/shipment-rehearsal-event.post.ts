import { defineEventHandler,getRouterParam,setHeader,readBody } from 'h3'
import { requireAdmin,requireAdminOrigin } from '../../../../../utils/admin-guard'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { recordShipmentRehearsalEvent,shipmentEventInput } from '../../../../../utils/shipment-rehearsal'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  const input=shipmentEventInput(await readBody(event))
  return {data:await useCommerceDb().begin(async tx=>{
    
    return recordShipmentRehearsalEvent(tx,admin.id,id,input)
  })}
})
