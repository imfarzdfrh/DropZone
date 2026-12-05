import { createError,defineEventHandler,getRouterParam,setHeader } from 'h3'
import { requireAdmin } from '../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  return useCommerceDb().begin(async tx=>{
    await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
    const [order]=await tx`
      SELECT o.status,o.total_toman::text AS total_toman,
        o.customer_id IS NOT DISTINCT FROM r.customer_id AS owner_matches,
        i.amount_toman::text AS intent_amount,s.id::text AS simulation_id,s.outcome,
        s.amount_toman::text AS simulated_amount,
        s.created_at>=i.created_at AND s.created_at<i.expires_at AS valid_time,
        EXISTS(SELECT 1 FROM commerce_payments p WHERE p.order_id=o.id) AS actual_payment
      FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
      LEFT JOIN commerce_operational_payment_intents i ON i.order_id=o.id
      LEFT JOIN commerce_operational_payment_simulations s ON s.intent_id=i.id
      WHERE o.id=${id}::uuid
    `
    if(!order)throw createError({statusCode:404,statusMessage:'Operational draft not found'})
    const rows=order.simulation_id?await tx`
      SELECT id::text AS id,amount_toman::text AS amount_toman,created_at::text AS created_at
      FROM commerce_operational_payment_refunds WHERE simulation_id=${String(order.simulation_id)}::uuid
      ORDER BY created_at,id LIMIT 50
    `:[]
    const [summary]=order.simulation_id?await tx`
      SELECT COALESCE(SUM(amount_toman),0)::text AS refunded,COUNT(*)::text AS count
      FROM commerce_operational_payment_refunds WHERE simulation_id=${String(order.simulation_id)}::uuid
    `:[{refunded:'0',count:'0'}]
    const refunded=BigInt(String(summary?.refunded ?? '0'))
    const remaining=order.outcome==='simulated_success'?BigInt(String(order.simulated_amount))-refunded:null
    return {data:{order_id:id,order_status:order.status,simulation_id:order.simulation_id,
      outcome:order.outcome,simulated_refunded_toman:refunded.toString(),simulated_remaining_toman:remaining?.toString()??null,
      refund_count:String(summary?.count??'0'),refunds:rows,
      can_simulate_refund:order.owner_matches===true && order.status==='cancelled' &&
        order.outcome==='simulated_success' && order.valid_time===true &&
        order.intent_amount===order.simulated_amount && order.total_toman===order.simulated_amount &&
        !order.actual_payment && remaining!==null && remaining>0n && BigInt(String(summary?.count??'0'))<50n,
      simulation_only:true as const,payment_verified:false as const,payment_enabled:false as const},amountUnit:'toman' as const}
  })
})
