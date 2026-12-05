import { createError } from 'h3'
import type postgres from 'postgres'
import { operationalRequestKey } from './operational-order'

export function simulationAmount(value: unknown): string {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,17}$/.test(value) ||
      BigInt(value)>900000000020000000n)
    throw createError({statusCode:400,statusMessage:'Expected exact positive integer amount in toman'})
  return value
}
export function simulationIntentInput(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({statusCode:400,statusMessage:'Invalid simulation intent'})
  const input = body as Record<string,unknown>
  if (Object.keys(input).some(key=>!['request_key','expected_total_toman'].includes(key)))
    throw createError({statusCode:400,statusMessage:'Unexpected simulation intent field'})
  return {key:operationalRequestKey(input.request_key),amount:simulationAmount(input.expected_total_toman)}
}

/** Only the local disposable sandbox route invokes this module.
 * No external payment, settlement, stock mutation or commerce_payments insert.
 * Order-first lock serializes with expiry and cancellation.
 */
export async function createSimulationIntent(tx: postgres.TransactionSql, customerId:string, orderId:string, key:string, amount:string) {
  const [order] = await tx`
    SELECT o.id::text AS id,o.status,o.total_toman::text AS total_toman,
      o.subtotal_toman::text AS subtotal_toman,o.shipping_toman::text AS shipping_toman,
      o.discount_toman::text AS discount_toman
    FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.id=${orderId}::uuid AND o.customer_id=${customerId}::uuid
      AND r.customer_id=${customerId}::uuid
    FOR UPDATE OF o
  `
  if (!order) throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  if (order.total_toman!==amount)
    throw createError({statusCode:409,statusMessage:'Order amount changed; review again'})
  const [existing] = await tx`
    SELECT id::text AS id,request_key,amount_toman::text AS amount_toman,
      expires_at::text AS expires_at,expires_at<=clock_timestamp() AS expired
    FROM commerce_operational_payment_intents WHERE order_id=${orderId}::uuid
  `
  if (existing) {
    if (existing.request_key!==key || existing.amount_toman!==amount)
      throw createError({statusCode:409,statusMessage:'A simulation intent already exists for this order'})
    if (order.status!=='pending_payment' || existing.expired)
      return {id:String(existing.id),order_id:orderId,amount_toman:amount,expires_at:String(existing.expires_at),
        status:order.status==='cancelled'?'cancelled':order.status!=='pending_payment'?'unavailable':'expired',
        replayed:true,payment_verified:false as const,payment_enabled:false as const}
  }
  if (order.status!=='pending_payment')
    throw createError({statusCode:409,statusMessage:'Order is not pending'})
  const [payment] = await tx`
    SELECT EXISTS (SELECT 1 FROM commerce_payments WHERE order_id=${orderId}::uuid) AS present
  `
  if (!payment || payment.present)
    throw createError({statusCode:409,statusMessage:'Order requires payment reconciliation'})
  const items = await tx`
    SELECT variant_id::text AS variant_id,quantity,line_total_toman::text AS total
    FROM commerce_order_items WHERE order_id=${orderId}::uuid ORDER BY variant_id FOR SHARE
  `
  const holds = await tx`
    SELECT h.variant_id::text AS variant_id,h.quantity,h.state,h.expires_at>clock_timestamp() AS valid,
      v.stock_reserved
    FROM commerce_operational_order_holds h JOIN commerce_product_variants v ON v.id=h.variant_id
    WHERE h.order_id=${orderId}::uuid ORDER BY v.id FOR SHARE OF v,h
  `
  const quantities = new Map(items.map(item=>[String(item.variant_id),Number(item.quantity)] as const))
  if (!items.length || items.length!==holds.length || holds.some(h=>h.state!=='held'||!h.valid||
      quantities.get(String(h.variant_id))!==Number(h.quantity)||Number(h.stock_reserved)<Number(h.quantity)))
    throw createError({statusCode:409,statusMessage:'Order reservation is invalid or expired'})
  const subtotal = items.reduce((sum,item)=>sum+BigInt(String(item.total)),0n)
  if (subtotal!==BigInt(String(order.subtotal_toman)) ||
      subtotal+BigInt(String(order.shipping_toman))-BigInt(String(order.discount_toman))!==BigInt(amount))
    throw createError({statusCode:409,statusMessage:'Order totals require reconciliation'})
  if (existing) {
    const [clock] = await tx`SELECT ${String(existing.expires_at)}::timestamptz<=clock_timestamp() AS expired`
    return {id:String(existing.id),order_id:orderId,amount_toman:amount,expires_at:String(existing.expires_at),
      status:!clock || clock.expired?'expired':'prepared',replayed:true,
      payment_verified:false as const,payment_enabled:false as const}
  }
  const [intent] = await tx`
    WITH deadline AS (
      SELECT clock_timestamp() AS started,MIN(expires_at) AS expires_at
      FROM commerce_operational_order_holds WHERE order_id=${orderId}::uuid
    )
    INSERT INTO commerce_operational_payment_intents(order_id,request_key,amount_toman,created_at,expires_at)
    SELECT ${orderId}::uuid,${key},${amount}::bigint,started,LEAST(expires_at,started+interval '15 minutes')
    FROM deadline WHERE expires_at>started
    RETURNING id::text AS id,expires_at::text AS expires_at
  `
  if (!intent) throw createError({statusCode:409,statusMessage:'Order reservation expired'})
  return {id:String(intent.id),order_id:orderId,amount_toman:amount,expires_at:String(intent.expires_at),
    status:'prepared',replayed:false,payment_verified:false as const,payment_enabled:false as const}
}
