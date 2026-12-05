import { defineEventHandler,setHeader } from 'h3'
import { requireAuthEnabled,requireCustomer } from '../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../utils/sandbox-order'
import { useCommerceDb } from '../../../utils/commerce-db'
import { customerRehearsalNotifications } from '../../../utils/customer-rehearsal-notifications'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  const data=await sql.begin(async tx=>{
    await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
    return customerRehearsalNotifications(tx,customer.id)
  })
  return {data,sandbox_harness:true as const}
})
