import { defineEventHandler,getRouterParam,readBody,setHeader } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { requireAuthEnabled,requireCustomer,requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { recordSimulationResult,simulationResultInput } from '../../../../../utils/payment-simulation'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  const input=simulationResultInput(await readBody(event))
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  const data=await sql.begin(tx=>recordSimulationResult(tx,customer.id,id,input))
  return {data,sandbox_harness:true as const,payment_verified:false as const,amountUnit:'toman' as const}
})
