import { createError } from 'h3'
import type postgres from 'postgres'
type Tx=postgres.TransactionSql
const boundary={simulation_only:true as const,external_delivery_enabled:false as const,payment_verified:false as const}

export async function customerRehearsalNotifications(tx:Tx,customerId:string){
  const rows=await tx`
    WITH owned AS (
      SELECT o.id,o.order_number::text AS order_number
      FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
      WHERE o.customer_id=${customerId}::uuid AND r.customer_id=${customerId}::uuid
    ), events AS (
      SELECT o.id AS order_id,o.order_number,'reservation:'||e.id::text AS event_key,
        e.event_type AS kind,e.created_at FROM owned o JOIN commerce_operational_order_events e ON e.order_id=o.id
      UNION ALL
      SELECT o.id,o.order_number,'simulation:'||s.id::text,s.outcome,s.created_at
        FROM owned o JOIN commerce_operational_payment_intents i ON i.order_id=o.id
        JOIN commerce_operational_payment_simulations s ON s.intent_id=i.id
      UNION ALL
      SELECT o.id,o.order_number,'refund:'||f.id::text,'refund_recorded_test',f.created_at
        FROM owned o JOIN commerce_operational_payment_intents i ON i.order_id=o.id
        JOIN commerce_operational_payment_simulations s ON s.intent_id=i.id
        JOIN commerce_operational_payment_refunds f ON f.simulation_id=s.id
      UNION ALL
      SELECT o.id,o.order_number,'allocation:'||a.id::text,'digital_allocated_test',a.created_at
        FROM owned o JOIN commerce_digital_rehearsal_allocations a ON a.order_id=o.id
      UNION ALL
      SELECT o.id,o.order_number,'rehearsal:'||e.id::text,'digital_handoff_test',e.created_at
        FROM owned o JOIN commerce_fulfillment_rehearsal_events e ON e.order_id=o.id
        WHERE e.kind='digital' AND e.step='handoff_rehearsed'
      UNION ALL
      SELECT o.id,o.order_number,'shipment:'||s.id::text,'shipment_created_test',s.created_at
        FROM owned o JOIN commerce_shipment_rehearsals s ON s.order_id=o.id
      UNION ALL
      SELECT o.id,o.order_number,'tracking:'||e.id::text,e.step,e.created_at
        FROM owned o JOIN commerce_shipment_rehearsals s ON s.order_id=o.id
        JOIN commerce_shipment_rehearsal_events e ON e.shipment_id=s.id
      UNION ALL
      SELECT o.id,o.order_number,'return:'||r.id::text,'return_requested_test',r.created_at
        FROM owned o JOIN commerce_return_rehearsals r ON r.order_id=o.id
      UNION ALL
      SELECT o.id,o.order_number,'decision:'||d.id::text,d.decision,d.created_at
        FROM owned o JOIN commerce_return_rehearsals r ON r.order_id=o.id
        JOIN commerce_return_rehearsal_decisions d ON d.return_id=r.id
    ), recent AS (
      SELECT * FROM events ORDER BY created_at DESC,event_key DESC LIMIT 50
    )
    SELECT e.order_id::text AS order_id,e.order_number,e.event_key,e.kind,e.created_at::text AS created_at,
      r.read_at::text AS read_at
    FROM recent e LEFT JOIN commerce_rehearsal_notification_reads r
      ON r.customer_id=${customerId}::uuid AND r.event_key=e.event_key
    ORDER BY e.created_at DESC,e.event_key DESC
  `
  const notifications=rows.map(row=>({order_id:String(row.order_id),order_number:String(row.order_number),
    event_key:String(row.event_key),kind:String(row.kind),created_at:String(row.created_at),read_at:row.read_at?String(row.read_at):null}))
  return {notifications,unread_recent:notifications.filter(row=>row.read_at===null).length,limit:50,...boundary}
}
export function notificationReadInput(body:unknown){
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>key!=='event_key'))
    throw createError({statusCode:400,statusMessage:'Invalid notification read request'})
  const key=(body as Record<string,unknown>).event_key
  if(typeof key!=='string'||key.length>100||!/^(reservation:[0-9]+|(?:simulation|refund|allocation|rehearsal|shipment|tracking|return|decision):[a-f0-9-]{36})$/.test(key))
    throw createError({statusCode:400,statusMessage:'Invalid notification key'})
  return key
}
export async function markRehearsalNotificationRead(tx:Tx,customerId:string,key:string){
  const feed=await customerRehearsalNotifications(tx,customerId)
  if(!feed.notifications.some(row=>row.event_key===key))
    throw createError({statusCode:404,statusMessage:'Notification not found in recent history'})
  await tx`
    INSERT INTO commerce_rehearsal_notification_reads(customer_id,event_key)
    VALUES (${customerId}::uuid,${key}) ON CONFLICT(customer_id,event_key) DO NOTHING
  `
  return customerRehearsalNotifications(tx,customerId)
}
