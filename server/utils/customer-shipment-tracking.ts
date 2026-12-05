import { createError } from 'h3'
import type postgres from 'postgres'
import { shipmentRehearsalState } from './shipment-rehearsal'

const stages=['packed_test','dispatch_test','delivery_test'] as const
const boundary={simulation_only:true as const,real_shipping_enabled:false as const,payment_verified:false as const}

/** Point-in-time, owner-scoped tracking history. Never a real carrier status. */
export async function customerShipmentTracking(tx:postgres.TransactionSql,customerId:string,orderId:string){
  const [owner]=await tx`
    SELECT o.id,sh.city,sh.province
    FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
    LEFT JOIN commerce_operational_order_shipping sh ON sh.order_id=o.id
    WHERE o.id=${orderId}::uuid AND o.customer_id=${customerId}::uuid AND r.customer_id=${customerId}::uuid
  `
  if(!owner)throw createError({statusCode:404,statusMessage:'Operational draft not found'})
  const state=await shipmentRehearsalState(tx,orderId)
  const [hold]=await tx`
    SELECT COUNT(*)::integer AS count,
      COUNT(*) FILTER(WHERE state='held' AND expires_at>clock_timestamp())::integer AS active
    FROM commerce_operational_order_holds WHERE order_id=${orderId}::uuid
  `
  const orderActive=state.order_status==='pending_payment'&&Number(hold?.count)>0&&hold?.count===hold?.active
  const consistent=state.consistent&&state.events.length<=stages.length&&state.events.every((event,index)=>event.step===stages[index])&&
    (!state.shipment||state.has_physical)
  const status=!consistent?'needs_review':!state.has_physical?'not_applicable':
    state.order_status==='cancelled'?'cancelled':!orderActive?'unavailable':
    !state.shipment?'waiting':!state.eligible?'unavailable':'tracking_preview'
  // Preserve labelled historical events even after cancellation, but never expose
  // a partial or inconsistent history as a successful delivery.
  const history=consistent&&state.has_physical&&state.shipment?{
    tracking_reference:String(state.shipment.tracking_reference),
    parcel_count:Number(state.shipment.parcel_count),
    created_at:String(state.shipment.created_at),
    events:state.events.map(event=>({step:String(event.step),created_at:String(event.created_at)})),
  }:null
  return {order_id:orderId,order_status:state.order_status,status,
    destination:state.has_physical&&owner.city&&owner.province?{city:String(owner.city),province:String(owner.province)}:null,
    history,...boundary}
}
