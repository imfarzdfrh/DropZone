import { createError } from 'h3'
import type postgres from 'postgres'
import { operationalOrderId,operationalRequestKey } from './operational-order'
import { rehearsalState } from './fulfillment-rehearsal'

type Tx=postgres.TransactionSql
function exactObject(body:unknown,keys:readonly string[]){
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!keys.includes(key)))
    throw createError({statusCode:400,statusMessage:'Invalid synthetic license request'})
  return body as Record<string,unknown>
}
export function batchInput(body:unknown){
  const input=exactObject(body,['variant_id','quantity','request_key'])
  if(typeof input.quantity!=='number'||!Number.isInteger(input.quantity)||input.quantity<1||input.quantity>100)
    throw createError({statusCode:400,statusMessage:'Synthetic quantity must be 1 to 100'})
  return {variantId:operationalOrderId(input.variant_id),quantity:input.quantity,key:operationalRequestKey(input.request_key)}
}
export function allocationInput(body:unknown){
  const input=exactObject(body,['request_key'])
  return operationalRequestKey(input.request_key)
}
const boundary={simulation_only:true as const,real_license_delivery_enabled:false as const,payment_verified:false as const}

export async function generateSyntheticBatch(tx:Tx,adminId:string,input:ReturnType<typeof batchInput>){
  // Serializes generation/allocation for the same variant. Unique key is global.
  const [variant]=await tx`
    SELECT v.id,p.kind FROM commerce_product_variants v JOIN commerce_products p ON p.id=v.product_id
    WHERE v.id=${input.variantId}::uuid FOR UPDATE OF v
  `
  if(!variant)throw createError({statusCode:404,statusMessage:'Variant not found'})
  const [prior]=await tx`
    SELECT id::text AS id,variant_id::text AS variant_id,quantity FROM commerce_digital_rehearsal_batches WHERE request_key=${input.key}
  `
  if(prior){
    if(prior.variant_id!==input.variantId||prior.quantity!==input.quantity)throw createError({statusCode:409,statusMessage:'Batch key already used'})
    return {batch_id:String(prior.id),quantity:input.quantity,replayed:true,...boundary}
  }
  if(variant.kind!=='digital')throw createError({statusCode:409,statusMessage:'Digital variant required'})
  const [count]=await tx`SELECT COALESCE(SUM(quantity),0)::text AS total FROM commerce_digital_rehearsal_batches WHERE variant_id=${input.variantId}::uuid`
  if(BigInt(String(count?.total??'0'))+BigInt(input.quantity)>1000n)
    throw createError({statusCode:409,statusMessage:'Synthetic inventory limit reached'})
  const [batch]=await tx`
    INSERT INTO commerce_digital_rehearsal_batches(variant_id,request_key,quantity,admin_id)
    VALUES (${input.variantId}::uuid,${input.key},${input.quantity},${adminId}::uuid)
    ON CONFLICT(request_key) DO NOTHING RETURNING id::text AS id
  `
  if(!batch)throw createError({statusCode:409,statusMessage:'Batch key already used'})
  await tx`
    INSERT INTO commerce_digital_rehearsal_units(batch_id,unit_number)
    SELECT ${String(batch.id)}::uuid,n FROM generate_series(1,${input.quantity}::integer) n
  `
  return {batch_id:String(batch.id),quantity:input.quantity,replayed:false,...boundary}
}
export async function syntheticInventory(tx:Tx,variantId:string){
  const [variant]=await tx`
    SELECT v.id::text AS id,v.sku,p.kind FROM commerce_product_variants v JOIN commerce_products p ON p.id=v.product_id
    WHERE v.id=${variantId}::uuid
  `
  if(!variant)throw createError({statusCode:404,statusMessage:'Variant not found'})
  const [counts]=await tx`
    SELECT COUNT(u.id)::integer AS generated,COUNT(a.unit_id)::integer AS assigned
    FROM commerce_digital_rehearsal_batches b JOIN commerce_digital_rehearsal_units u ON u.batch_id=b.id
    LEFT JOIN commerce_digital_rehearsal_assignments a ON a.unit_id=u.id WHERE b.variant_id=${variantId}::uuid
  `
  const generated=Number(counts?.generated??0),assigned=Number(counts?.assigned??0)
  return {variant_id:variantId,sku:String(variant.sku),kind:String(variant.kind),generated,assigned,available:generated-assigned,...boundary}
}
export async function syntheticAllocationState(tx:Tx,orderId:string){
  const state=await rehearsalState(tx,orderId)
  const digital=state.groups.find(group=>group.kind==='digital')
  const [allocation]=await tx`
    SELECT id::text AS id,created_at::text AS created_at FROM commerce_digital_rehearsal_allocations WHERE order_id=${orderId}::uuid
  `
  const lines=await tx`
    SELECT oi.id::text AS item_id,oi.variant_id::text AS variant_id,oi.sku_snapshot AS sku,oi.title_snapshot AS title,oi.quantity,
      (SELECT COUNT(*)::integer FROM commerce_digital_rehearsal_assignments a WHERE a.order_item_id=oi.id) AS assigned,
      (SELECT COUNT(*)::integer FROM commerce_digital_rehearsal_batches b
        JOIN commerce_digital_rehearsal_units u ON u.batch_id=b.id
        LEFT JOIN commerce_digital_rehearsal_assignments a ON a.unit_id=u.id
        WHERE b.variant_id=oi.variant_id AND a.unit_id IS NULL) AS available
    FROM commerce_order_items oi WHERE oi.order_id=${orderId}::uuid AND oi.fulfillment_kind='digital' ORDER BY oi.variant_id
  `
  return {order_id:orderId,order_status:state.order_status,allocation:allocation?{id:String(allocation.id),created_at:String(allocation.created_at)}:null,
    lines,eligible:state.eligible&&!!digital?.events.some(e=>e.step==='prepared')&&lines.length>0&&!allocation,
    ...boundary}
}
export async function allocateSyntheticLicenses(tx:Tx,adminId:string,orderId:string,key:string){
  const [order]=await tx`SELECT o.id FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id WHERE o.id=${orderId}::uuid FOR UPDATE OF o`
  if(!order)throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  const [prior]=await tx`SELECT id::text AS id,request_key FROM commerce_digital_rehearsal_allocations WHERE order_id=${orderId}::uuid`
  if(prior){
    if(prior.request_key!==key)throw createError({statusCode:409,statusMessage:'Order already has a synthetic allocation'})
    return {replayed:true,...await syntheticAllocationState(tx,orderId)}
  }
  // Acquire all variant locks in a stable order before inspecting available units.
  await tx`
    SELECT v.id FROM commerce_product_variants v WHERE v.id IN (
      SELECT oi.variant_id FROM commerce_order_items oi WHERE oi.order_id=${orderId}::uuid AND oi.fulfillment_kind='digital'
    ) ORDER BY v.id FOR UPDATE
  `
  const state=await syntheticAllocationState(tx,orderId)
  if(!state.eligible)throw createError({statusCode:409,statusMessage:'Synthetic allocation unavailable'})
  if(state.lines.some(line=>Number(line.available)<Number(line.quantity)||Number(line.assigned)!==0))
    throw createError({statusCode:409,statusMessage:'Insufficient or inconsistent synthetic inventory'})
  const [allocation]=await tx`
    INSERT INTO commerce_digital_rehearsal_allocations(order_id,request_key,admin_id)
    VALUES (${orderId}::uuid,${key},${adminId}::uuid) RETURNING id::text AS id
  `
  if(!allocation)throw createError({statusCode:503,statusMessage:'Synthetic allocation unavailable'})
  for(const line of state.lines){
    const units=await tx`
      SELECT u.id::text AS id FROM commerce_digital_rehearsal_batches b
      JOIN commerce_digital_rehearsal_units u ON u.batch_id=b.id
      WHERE b.variant_id=${String(line.variant_id)}::uuid AND NOT EXISTS(
        SELECT 1 FROM commerce_digital_rehearsal_assignments a WHERE a.unit_id=u.id)
      ORDER BY b.created_at,b.id,u.unit_number LIMIT ${Number(line.quantity)}
    `
    if(units.length!==Number(line.quantity))throw createError({statusCode:409,statusMessage:'Synthetic inventory changed'})
    for(const unit of units)await tx`
      INSERT INTO commerce_digital_rehearsal_assignments(allocation_id,unit_id,order_item_id)
      VALUES (${String(allocation.id)}::uuid,${String(unit.id)}::uuid,${String(line.item_id)}::uuid)
    `
  }
  return {replayed:false,...await syntheticAllocationState(tx,orderId)}
}
