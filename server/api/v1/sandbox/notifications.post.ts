import { defineEventHandler,setHeader,readBody } from 'h3'
import { requireAuthEnabled,requireCustomer,requireCustomerOrigin } from '../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../utils/sandbox-order'
import { useCommerceDb } from '../../../utils/commerce-db'
import { markRehearsalNotificationRead,notificationReadInput } from '../../../utils/customer-rehearsal-notifications'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const key=notificationReadInput(await readBody(event))
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  const data=await sql.begin(async tx=>{
    
    return markRehearsalNotificationRead(tx,customer.id,key)
  })
  return {data,sandbox_harness:true as const}
})
