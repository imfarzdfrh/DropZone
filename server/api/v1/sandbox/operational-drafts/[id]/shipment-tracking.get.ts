import { defineEventHandler,getRouterParam,setHeader } from 'h3'
import { requireAuthEnabled,requireCustomer } from '../../../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { customerShipmentTracking } from '../../../../../utils/customer-shipment-tracking'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  const id=operationalOrderId(getRouterParam(event,'id'))
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  const data=await sql.begin(async tx=>{
    await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
    return customerShipmentTracking(tx,customer.id,id)
  })
  return {data,sandbox_harness:true as const}
})
