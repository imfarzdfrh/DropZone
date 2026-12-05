import { createError } from 'h3'
import type postgres from 'postgres'
import { operationalOrderId, operationalRequestKey } from './operational-order'
import { simulationAmount } from './operational-payment'

export function refundSimulationInput(body:unknown) {
  if (!body || typeof body!=='object' || Array.isArray(body))
    throw createError({statusCode:400,statusMessage:'Invalid simulated refund request'})
  const input=body as Record<string,unknown>
  if (Object.keys(input).some(key=>!['simulation_id','request_key','amount_toman','expected_remaining_toman'].includes(key)))
    throw createError({statusCode:400,statusMessage:'Unexpected simulated refund field'})
  return {simulationId:operationalOrderId(input.simulation_id),key:operationalRequestKey(input.request_key),
    amount:simulationAmount(input.amount_toman),expectedRemaining:simulationAmount(input.expected_remaining_toman)}
}
type RefundInput=ReturnType<typeof refundSimulationInput>

/** Only the local, administrator-authenticated sandbox handler may call this.
 * All simulated refunds for an order serialize on the same order row.
 * This ledger does not affect money, inventory or the order status.
 */
export async function recordSimulatedRefund(tx:postgres.TransactionSql,adminId:string,orderId:string,input:RefundInput) {
  const [order]=await tx`
    SELECT o.status,o.total_toman::text AS total_toman,
      o.customer_id IS NOT DISTINCT FROM r.customer_id AS owner_matches
    FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.id=${orderId}::uuid FOR UPDATE OF o
  `
  if (!order) throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  const [result]=await tx`
    SELECT s.id::text AS id,s.outcome,s.amount_toman::text AS amount_toman,
      i.amount_toman::text AS intent_amount,
      s.created_at>=i.created_at AND s.created_at<i.expires_at AS valid_time
    FROM commerce_operational_payment_simulations s
    JOIN commerce_operational_payment_intents i ON i.id=s.intent_id
    WHERE i.order_id=${orderId}::uuid AND s.id=${input.simulationId}::uuid
  `
  if (!result) throw createError({statusCode:404,statusMessage:'Simulation result not found'})
  const [actualPayment]=await tx`SELECT EXISTS (SELECT 1 FROM commerce_payments WHERE order_id=${orderId}::uuid) AS present`
  if (!order.owner_matches || order.status!=='cancelled' || result.outcome!=='simulated_success' ||
      !result.valid_time || result.amount_toman!==result.intent_amount ||
      result.amount_toman!==order.total_toman || !actualPayment || actualPayment.present)
    throw createError({statusCode:409,statusMessage:'Simulation refund requires a consistent cancelled order and successful test result'})
  const [prior]=await tx`
    SELECT id::text AS id,amount_toman::text AS amount_toman,created_at::text AS created_at
    FROM commerce_operational_payment_refunds WHERE simulation_id=${input.simulationId}::uuid AND request_key=${input.key}
  `
  const [summary]=await tx`
    SELECT COALESCE(SUM(amount_toman),0)::text AS refunded,COUNT(*)::integer AS count
    FROM commerce_operational_payment_refunds WHERE simulation_id=${input.simulationId}::uuid
  `
  const refunded=BigInt(String(summary?.refunded ?? '0'))
  const remaining=BigInt(String(result.amount_toman))-refunded
  if (remaining<0n) throw createError({statusCode:409,statusMessage:'Simulation refund ledger requires reconciliation'})
  const response=(id:unknown,createdAt:unknown,replayed:boolean,total:bigint,left:bigint)=>({
    id:String(id),order_id:orderId,simulation_id:input.simulationId,amount_toman:input.amount,
    simulated_refunded_toman:total.toString(),simulated_remaining_toman:left.toString(),
    created_at:String(createdAt),replayed,simulation_only:true as const,payment_verified:false as const,payment_enabled:false as const,
  })
  if (prior) {
    if (prior.amount_toman!==input.amount)
      throw createError({statusCode:409,statusMessage:'Refund key already used with a different amount'})
    return response(prior.id,prior.created_at,true,refunded,remaining)
  }
  if (remaining!==BigInt(input.expectedRemaining) || BigInt(input.amount)>remaining || Number(summary?.count)>=50)
    throw createError({statusCode:409,statusMessage:'Refund balance changed, exceeded or ledger limit reached'})
  const [saved]=await tx`
    INSERT INTO commerce_operational_payment_refunds(simulation_id,request_key,amount_toman,requested_by_admin)
    VALUES (${input.simulationId}::uuid,${input.key},${input.amount}::bigint,${adminId}::uuid)
    RETURNING id::text AS id,created_at::text AS created_at
  `
  if (!saved) throw createError({statusCode:503,statusMessage:'Simulation refund unavailable'})
  return response(saved.id,saved.created_at,false,refunded+BigInt(input.amount),remaining-BigInt(input.amount))
}
