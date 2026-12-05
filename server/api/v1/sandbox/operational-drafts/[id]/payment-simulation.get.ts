import { createError,defineEventHandler,getRouterParam,setHeader } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { requireAuthEnabled,requireCustomer } from '../../../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  const id=operationalOrderId(getRouterParam(event,'id'))
  const sql=useCommerceDb()
  const customer=await requireCustomer(event,sql)
  const [row]=await sql`
    SELECT o.status AS order_status,i.id::text AS intent_id,
      i.amount_toman::text AS amount_toman,i.expires_at::text AS expires_at,
      i.expires_at<=clock_timestamp() AS expired,
      s.id::text AS result_id,s.outcome,s.simulated_reference::text AS simulated_reference,
      s.created_at::text AS result_created_at
    FROM commerce_orders o
    JOIN commerce_operational_order_requests r ON r.order_id=o.id
    LEFT JOIN commerce_operational_payment_intents i ON i.order_id=o.id
    LEFT JOIN commerce_operational_payment_simulations s ON s.intent_id=i.id
    WHERE o.id=${id}::uuid AND o.customer_id=${customer.id}::uuid AND r.customer_id=${customer.id}::uuid
  `
  if (!row) throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  return {data:{order_id:id,order_status:String(row.order_status),
    intent:row.intent_id?{id:String(row.intent_id),amount_toman:String(row.amount_toman),
      expires_at:String(row.expires_at),
      status:row.order_status==='cancelled'?'cancelled':row.order_status!=='pending_payment'?'unavailable':
        row.expired?'expired':row.result_id?'result_recorded':'prepared'}:null,
    result:row.result_id?{id:String(row.result_id),outcome:String(row.outcome),
      simulated_reference:String(row.simulated_reference),created_at:String(row.result_created_at)}:null,
    payment_verified:false as const,payment_enabled:false as const},
    sandbox_harness:true as const,amountUnit:'toman' as const}
})
