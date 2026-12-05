import { createError } from 'h3'
import type postgres from 'postgres'
import { operationalRequestKey } from './operational-order'
import { shipmentRehearsalState } from './shipment-rehearsal'

type Tx=postgres.TransactionSql
const reasons=['damaged','wrong_item','defective','changed_mind','other'] as const
const decisions=['approved_test','rejected_test'] as const
const boundary={simulation_only:true as const,real_return_enabled:false as const,payment_verified:false as const,refund_enabled:false as const}
function exact(body:unknown,keys:readonly string[]){
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!keys.includes(key)))
    throw createError({statusCode:400,statusMessage:'Invalid return rehearsal input'})
  return body as Record<string,unknown>
}
export function returnRequestInput(body:unknown){
  const input=exact(body,['request_key','reason'])
  const reason=reasons.find(value=>value===input.reason)
  if(!reason)throw createError({statusCode:400,statusMessage:'Invalid return reason'})
  return {key:operationalRequestKey(input.request_key),reason}
}
export function returnDecisionInput(body:unknown){
  const input=exact(body,['request_key','decision'])
  const decision=decisions.find(value=>value===input.decision)
  if(!decision)throw createError({statusCode:400,statusMessage:'Invalid return decision'})
  return {key:operationalRequestKey(input.request_key),decision}
}
async function ownerCheck(tx:Tx,id:string,customerId:string|null,lock=false){
  const [order]=lock?await tx`
    SELECT o.id FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.id=${id}::uuid AND (${customerId}::uuid IS NULL OR (o.customer_id=${customerId}::uuid AND r.customer_id=${customerId}::uuid))
    FOR UPDATE OF o
  `:await tx`
    SELECT o.id FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.id=${id}::uuid AND (${customerId}::uuid IS NULL OR (o.customer_id=${customerId}::uuid AND r.customer_id=${customerId}::uuid))
  `
  if(!order)throw createError({statusCode:404,statusMessage:'Operational draft not found'})
}
export async function returnRehearsalState(tx:Tx,id:string,customerId:string|null){
  await ownerCheck(tx,id,customerId)
  const shipment=await shipmentRehearsalState(tx,id)
  const [record]=await tx`
    SELECT r.id::text AS id,r.reason,r.created_at::text AS created_at,
      d.decision,d.created_at::text AS decided_at
    FROM commerce_return_rehearsals r LEFT JOIN commerce_return_rehearsal_decisions d ON d.return_id=r.id
    WHERE r.order_id=${id}::uuid
  `
  const eligible=shipment.eligible&&shipment.consistent&&shipment.has_physical&&!!shipment.shipment&&
    shipment.events.map(event=>event.step).join(',')==='packed_test,dispatch_test,delivery_test'
  return {order_id:id,order_status:shipment.order_status,has_physical:shipment.has_physical,
    can_request:eligible&&!record,can_review:eligible&&!!record&&!record.decision,
    request:record?{id:String(record.id),reason:String(record.reason),created_at:String(record.created_at),
      decision:record.decision?String(record.decision):null,decided_at:record.decided_at?String(record.decided_at):null}:null,...boundary}
}
export async function requestReturnRehearsal(tx:Tx,customerId:string,id:string,input:ReturnType<typeof returnRequestInput>){
  await ownerCheck(tx,id,customerId,true)
  const [prior]=await tx`SELECT request_key,reason FROM commerce_return_rehearsals WHERE order_id=${id}::uuid`
  if(prior){
    if(prior.request_key!==input.key||prior.reason!==input.reason)throw createError({statusCode:409,statusMessage:'Return rehearsal already requested'})
    return {replayed:true,...await returnRehearsalState(tx,id,customerId)}
  }
  if(!(await returnRehearsalState(tx,id,customerId)).can_request)
    throw createError({statusCode:409,statusMessage:'Return rehearsal unavailable'})
  await tx`INSERT INTO commerce_return_rehearsals(order_id,request_key,reason) VALUES (${id}::uuid,${input.key},${input.reason})`
  return {replayed:false,...await returnRehearsalState(tx,id,customerId)}
}
export async function decideReturnRehearsal(tx:Tx,adminId:string,id:string,input:ReturnType<typeof returnDecisionInput>){
  await ownerCheck(tx,id,null,true)
  const [record]=await tx`SELECT id::text AS id FROM commerce_return_rehearsals WHERE order_id=${id}::uuid`
  if(!record)throw createError({statusCode:409,statusMessage:'Return rehearsal not requested'})
  const [prior]=await tx`SELECT request_key,decision FROM commerce_return_rehearsal_decisions WHERE return_id=${String(record.id)}::uuid`
  if(prior){
    if(prior.request_key!==input.key||prior.decision!==input.decision)throw createError({statusCode:409,statusMessage:'Return decision already recorded'})
    return {replayed:true,...await returnRehearsalState(tx,id,null)}
  }
  if(!(await returnRehearsalState(tx,id,null)).can_review)throw createError({statusCode:409,statusMessage:'Return review unavailable'})
  await tx`
    INSERT INTO commerce_return_rehearsal_decisions(return_id,request_key,decision,admin_id)
    VALUES (${String(record.id)}::uuid,${input.key},${input.decision},${adminId}::uuid)
  `
  return {replayed:false,...await returnRehearsalState(tx,id,null)}
}
