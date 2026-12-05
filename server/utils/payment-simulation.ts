import { createError } from 'h3'
import type postgres from 'postgres'
import { operationalOrderId, operationalRequestKey } from './operational-order'
import { createSimulationIntent, simulationAmount } from './operational-payment'

export function simulationResultInput(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({statusCode:400,statusMessage:'Invalid simulation result request'})
  const input = body as Record<string,unknown>
  if (Object.keys(input).some(key=>!['intent_id','event_key','expected_total_toman','outcome'].includes(key)))
    throw createError({statusCode:400,statusMessage:'Unexpected simulation result field'})
  if (input.outcome!=='simulated_success' && input.outcome!=='simulated_failure')
    throw createError({statusCode:400,statusMessage:'Invalid simulated outcome'})
  return {intentId:operationalOrderId(input.intent_id),eventKey:operationalRequestKey(input.event_key),
    amount:simulationAmount(input.expected_total_toman),outcome:input.outcome}
}
type SimulationInput = ReturnType<typeof simulationResultInput>

/** Local deterministic simulator. No external gateway response is trusted,
 * no bank transaction or real verification occurs. One terminal test outcome
 * per intent. The order lock serializes with cancellation and expiry.
 */
export async function recordSimulationResult(tx:postgres.TransactionSql,customerId:string,orderId:string,input:SimulationInput) {
  const [order]=await tx`
    SELECT o.id::text AS id,o.status,o.total_toman::text AS total_toman
    FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.id=${orderId}::uuid AND o.customer_id=${customerId}::uuid AND r.customer_id=${customerId}::uuid
    FOR UPDATE OF o
  `
  if (!order) throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  const [intent]=await tx`
    SELECT id::text AS id,request_key,amount_toman::text AS amount_toman
    FROM commerce_operational_payment_intents
    WHERE order_id=${orderId}::uuid AND id=${input.intentId}::uuid
  `
  if (!intent) throw createError({statusCode:404,statusMessage:'Simulation intent not found'})
  if (intent.amount_toman!==input.amount || order.total_toman!==input.amount)
    throw createError({statusCode:409,statusMessage:'Simulation amount mismatch'})
  const [prior]=await tx`
    SELECT id::text AS id,event_key,outcome,amount_toman::text AS amount_toman,
      simulated_reference::text AS simulated_reference,created_at::text AS created_at
    FROM commerce_operational_payment_simulations WHERE intent_id=${input.intentId}::uuid
  `
  if (prior) {
    if (prior.event_key!==input.eventKey || prior.outcome!==input.outcome || prior.amount_toman!==input.amount)
      throw createError({statusCode:409,statusMessage:'Simulation already recorded with different input'})
    return {id:String(prior.id),intent_id:input.intentId,order_id:orderId,outcome:String(prior.outcome),
      amount_toman:input.amount,simulated_reference:String(prior.simulated_reference),created_at:String(prior.created_at),
      replayed:true,payment_verified:false as const,payment_enabled:false as const}
  }
  // Reuse the exact same reservation and amount validation as intent preparation.
  const verified=await createSimulationIntent(tx,customerId,orderId,String(intent.request_key),input.amount)
  if (verified.id!==input.intentId || verified.status!=='prepared')
    throw createError({statusCode:409,statusMessage:'Simulation intent is no longer active'})
  const [result]=await tx`
    WITH instant AS MATERIALIZED (SELECT clock_timestamp() AS recorded_at)
    INSERT INTO commerce_operational_payment_simulations (intent_id,event_key,outcome,amount_toman,created_at)
    SELECT i.id,${input.eventKey},${input.outcome},i.amount_toman,t.recorded_at
    FROM commerce_operational_payment_intents i CROSS JOIN instant t
    WHERE i.id=${input.intentId}::uuid AND i.created_at<=t.recorded_at AND i.expires_at>t.recorded_at
      AND NOT EXISTS (SELECT 1 FROM commerce_operational_order_holds h
        WHERE h.order_id=i.order_id AND (h.state<>'held' OR h.expires_at<=t.recorded_at))
    RETURNING id::text AS id,simulated_reference::text AS simulated_reference,created_at::text AS created_at
  `
  if (!result) throw createError({statusCode:409,statusMessage:'Simulation intent expired'})
  return {id:String(result.id),intent_id:input.intentId,order_id:orderId,outcome:input.outcome,
    amount_toman:input.amount,simulated_reference:String(result.simulated_reference),created_at:String(result.created_at),
    replayed:false,payment_verified:false as const,payment_enabled:false as const}
}
