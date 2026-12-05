import { defineEventHandler,getRouterParam,setHeader,readBody } from 'h3'
import { requireAuthEnabled,requireCustomer,requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { requestReturnRehearsal,returnRequestInput } from '../../../../../utils/return-rehearsal'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const customer=await requireCustomer(event,useCommerceDb())
  const id=operationalOrderId(getRouterParam(event,'id'))
  const input=returnRequestInput(await readBody(event))
  const data=await useCommerceDb().begin(async tx=>{
    
    return requestReturnRehearsal(tx,customer.id,id,input)
  })
  return {data,sandbox_harness:true as const}
})
