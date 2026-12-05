import { createError } from 'h3'
import type postgres from 'postgres'
import { operationalRequestKey } from './operational-order'

export const rehearsalSteps=['reviewed','prepared','handoff_rehearsed'] as const
export type RehearsalStep=typeof rehearsalSteps[number]
export function nextRehearsalStep(history:readonly string[]):RehearsalStep|null {
  if(history.length>=rehearsalSteps.length||history.some((step,index)=>step!==rehearsalSteps[index]))return null
  return rehearsalSteps[history.length]??null
}
export function rehearsalInput(body:unknown){
  if(!body||typeof body!=='object'||Array.isArray(body))throw createError({statusCode:400,statusMessage:'Invalid rehearsal input'})
  const input=body as Record<string,unknown>
  if(Object.keys(input).some(key=>!['kind','step','request_key'].includes(key))||
    (input.kind!=='digital'&&input.kind!=='physical')||
    !rehearsalSteps.some(step=>step===input.step))
    throw createError({statusCode:400,statusMessage:'Invalid rehearsal step or kind'})
  return {kind:input.kind,step:input.step as RehearsalStep,key:operationalRequestKey(input.request_key)}
}
type Tx=postgres.TransactionSql
/** Caller locks order for writes. Reads use a repeatable read snapshot. */
export async function rehearsalState(tx:Tx,id:string){
  const [order]=await tx`
    SELECT o.status,o.subtotal_toman::text AS subtotal_toman,o.total_toman::text AS total_toman,
      o.shipping_toman::text AS shipping_toman,o.discount_toman::text AS discount_toman,
      o.customer_id IS NOT DISTINCT FROM r.customer_id AS owner_matches,
      o.shipping_address IS NOT NULL AS address_present,
      sh.order_id IS NOT NULL AS shipping_present,
      EXISTS(SELECT 1 FROM commerce_payments p WHERE p.order_id=o.id) AS actual_payment,
      EXISTS(SELECT 1 FROM commerce_shipments sp WHERE sp.order_id=o.id) AS actual_shipment,
      (s.outcome='simulated_success' AND s.amount_toman=i.amount_toman AND i.amount_toman=o.total_toman
        AND s.created_at>=i.created_at AND s.created_at<i.expires_at AND i.expires_at>clock_timestamp()) AS valid_simulation
    FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
    LEFT JOIN commerce_operational_order_shipping sh ON sh.order_id=o.id
    LEFT JOIN commerce_operational_payment_intents i ON i.order_id=o.id
    LEFT JOIN commerce_operational_payment_simulations s ON s.intent_id=i.id
    WHERE o.id=${id}::uuid
  `
  if(!order)throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  const items=await tx`
    SELECT oi.fulfillment_kind AS kind,oi.quantity,h.quantity AS hold_quantity,
      oi.line_total_toman::text AS line_total_toman,v.stock_reserved,
      h.state,h.expires_at>clock_timestamp() AS hold_valid
    FROM commerce_order_items oi
    LEFT JOIN commerce_operational_order_holds h ON h.order_id=oi.order_id AND h.variant_id=oi.variant_id
    LEFT JOIN commerce_product_variants v ON v.id=oi.variant_id
    WHERE oi.order_id=${id}::uuid
  `
  const [holdCount]=await tx`SELECT COUNT(*)::integer AS count FROM commerce_operational_order_holds WHERE order_id=${id}::uuid`
  const events=await tx`
    SELECT id::text AS id,kind,step,created_at::text AS created_at
    FROM commerce_fulfillment_rehearsal_events WHERE order_id=${id}::uuid
    ORDER BY created_at,id
  `
  const physical=items.some(item=>item.kind==='physical')
  const subtotal=items.reduce((sum,item)=>sum+BigInt(String(item.line_total_toman)),0n)
  const totalsMatch=subtotal===BigInt(String(order.subtotal_toman))&&
    subtotal+BigInt(String(order.shipping_toman))-BigInt(String(order.discount_toman))===BigInt(String(order.total_toman))
  const validHistory=(['digital','physical'] as const).every(kind=>{
    const history=events.filter(event=>event.kind===kind)
    return (!history.length||items.some(item=>item.kind===kind))&&
      history.length<=rehearsalSteps.length&&history.every((event,index)=>event.step===rehearsalSteps[index])
  })
  const eligible=totalsMatch&&validHistory&&order.status==='pending_payment'&&order.owner_matches===true&&order.valid_simulation===true&&
    !order.actual_payment&&!order.actual_shipment&&items.length>0&&items.length===Number(holdCount?.count)&&
    items.every(item=>(item.kind==='physical'||item.kind==='digital')&&item.quantity===item.hold_quantity&&item.state==='held'&&item.hold_valid===true&&Number(item.stock_reserved)>=Number(item.quantity))&&
    (physical?(order.shipping_present===true&&order.address_present===true):(!order.shipping_present&&!order.address_present))
  return {order_id:id,order_status:String(order.status),eligible,
    groups:(['digital','physical'] as const).filter(kind=>items.some(item=>item.kind===kind)).map(kind=>{
      const history=events.filter(event=>event.kind===kind)
      return {kind,next_step:eligible?nextRehearsalStep(history.map(event=>String(event.step))):null,events:history}
    }),simulation_only:true as const,payment_verified:false as const,live_fulfillment_enabled:false as const}
}
export async function recordRehearsalStep(tx:Tx,adminId:string,id:string,input:ReturnType<typeof rehearsalInput>){
  const [order]=await tx`SELECT o.id FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id WHERE o.id=${id}::uuid FOR UPDATE OF o`
  if(!order)throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  const [prior]=await tx`SELECT id::text AS id,kind,step FROM commerce_fulfillment_rehearsal_events WHERE order_id=${id}::uuid AND request_key=${input.key}`
  if(prior){
    if(prior.kind!==input.kind||prior.step!==input.step)throw createError({statusCode:409,statusMessage:'Rehearsal key already used'})
    return {event_id:String(prior.id),replayed:true,...await rehearsalState(tx,id)}
  }
  const state=await rehearsalState(tx,id)
  if(!state.eligible||state.groups.find(group=>group.kind===input.kind)?.next_step!==input.step)
    throw createError({statusCode:409,statusMessage:'Rehearsal step unavailable'})
  const [event]=await tx`
    INSERT INTO commerce_fulfillment_rehearsal_events(order_id,kind,step,request_key,admin_id)
    VALUES (${id}::uuid,${input.kind},${input.step},${input.key},${adminId}::uuid)
    RETURNING id::text AS id
  `
  if(!event)throw createError({statusCode:503,statusMessage:'Rehearsal event unavailable'})
  return {event_id:String(event.id),replayed:false,...await rehearsalState(tx,id)}
}
