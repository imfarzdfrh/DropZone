import { defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { createSimulationIntent, simulationIntentInput } from '../../../../../utils/operational-payment'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  const input=simulationIntentInput(await readBody(event))
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  const data=await sql.begin(tx=>createSimulationIntent(tx,customer.id,id,input.key,input.amount))
  return {data,sandbox_harness:true as const,amountUnit:'toman' as const,payment_verified:false as const}
})
