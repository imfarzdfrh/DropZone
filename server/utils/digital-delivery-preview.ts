import { createError } from 'h3'
import type postgres from 'postgres'
import { rehearsalState } from './fulfillment-rehearsal'

const boundary={simulation_only:true as const,real_license_delivery_enabled:false as const,payment_verified:false as const}
type Tx=postgres.TransactionSql

/** Owner-scoped, read-only view of synthetic references, never real codes. */
export async function digitalDeliveryPreview(tx:Tx,customerId:string,orderId:string){
  const [owner]=await tx`
    SELECT o.id FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.id=${orderId}::uuid AND o.customer_id=${customerId}::uuid AND r.customer_id=${customerId}::uuid
  `
  if(!owner)throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  const result=(status:'not_applicable'|'waiting'|'unavailable'|'preview_ready',items:Array<{title:string;sku:string;references:string[]}>=[])=>({
    order_id:orderId,status,items,...boundary,
  })
  const state=await rehearsalState(tx,orderId)
  const digital=state.groups.find(group=>group.kind==='digital')
  if(!digital)return result('not_applicable')
  if(!state.eligible)return result('unavailable')
  if(digital.events.map(event=>event.step).join(',')!=='reviewed,prepared,handoff_rehearsed')return result('waiting')
  const [allocation]=await tx`
    SELECT id::text AS id FROM commerce_digital_rehearsal_allocations WHERE order_id=${orderId}::uuid
  `
  if(!allocation)return result('waiting')
  const lines=await tx`
    SELECT id::text AS id,variant_id::text AS variant_id,title_snapshot AS title,sku_snapshot AS sku,quantity
    FROM commerce_order_items WHERE order_id=${orderId}::uuid AND fulfillment_kind='digital' ORDER BY id
  `
  // Read every assignment for this allocation and reject cross-order,
  // cross-variant or unexpected quantities rather than exposing partial data.
  const assignments=await tx`
    SELECT a.order_item_id::text AS item_id,u.id::text AS unit_id,b.variant_id::text AS variant_id
    FROM commerce_digital_rehearsal_assignments a
    JOIN commerce_digital_rehearsal_units u ON u.id=a.unit_id
    JOIN commerce_digital_rehearsal_batches b ON b.id=u.batch_id
    WHERE a.allocation_id=${String(allocation.id)}::uuid ORDER BY a.order_item_id,u.id
  `
  const quantities=lines.reduce((sum,line)=>sum+Number(line.quantity),0)
  if(!lines.length||assignments.length!==quantities)return result('unavailable')
  const items:Array<{title:string;sku:string;references:string[]}>=[]
  for(const line of lines){
    const units=assignments.filter(unit=>unit.item_id===line.id&&unit.variant_id===line.variant_id)
    if(units.length!==Number(line.quantity))return result('unavailable')
    items.push({title:String(line.title),sku:String(line.sku),references:units.map(unit=>'TEST-'+String(unit.unit_id))})
  }
  // The earlier snapshot can still become time-expired while being read.
  const [fresh]=await tx`
    SELECT i.expires_at>clock_timestamp() AND NOT EXISTS(
      SELECT 1 FROM commerce_operational_order_holds h
      WHERE h.order_id=i.order_id AND (h.state<>'held' OR h.expires_at<=clock_timestamp())
    ) AS valid FROM commerce_operational_payment_intents i WHERE i.order_id=${orderId}::uuid
  `
  return fresh?.valid===true?result('preview_ready',items):result('unavailable')
}
