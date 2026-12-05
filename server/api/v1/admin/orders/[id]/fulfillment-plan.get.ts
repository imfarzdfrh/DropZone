import { createError,defineEventHandler,getRouterParam,setHeader } from 'h3'
import { requireAdmin } from '../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { buildFulfillmentPlan,normalizeFulfillmentKind } from '../../../../../utils/fulfillment-plan'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  try {
    return await useCommerceDb().begin(async tx=>{
      await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
      const [order]=await tx`
        SELECT o.status,o.customer_id IS NOT DISTINCT FROM r.customer_id AS owner_matches,
          o.shipping_address IS NOT NULL AS shipping_address_present,
          sh.order_id IS NOT NULL AS shipping_snapshot,sh.province,sh.city,sh.carrier_name,sh.service_name,
          s.outcome AS simulation_outcome,
          EXISTS(SELECT 1 FROM commerce_payments p WHERE p.order_id=o.id) AS actual_payment_record,
          EXISTS(SELECT 1 FROM commerce_shipments sp WHERE sp.order_id=o.id) AS existing_shipment
        FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
        LEFT JOIN commerce_operational_order_shipping sh ON sh.order_id=o.id
        LEFT JOIN commerce_operational_payment_intents i ON i.order_id=o.id
        LEFT JOIN commerce_operational_payment_simulations s ON s.intent_id=i.id
        WHERE o.id=${id}::uuid
      `
      if(!order)throw createError({statusCode:404,statusMessage:'Operational order not found'})
      const rows=await tx`
        SELECT sku_snapshot AS sku,title_snapshot AS title,quantity,fulfillment_kind
        FROM commerce_order_items WHERE order_id=${id}::uuid ORDER BY id
      `
      const plan=buildFulfillmentPlan(rows.map(row=>({sku:String(row.sku),title:String(row.title),
        quantity:Number(row.quantity),kind:normalizeFulfillmentKind(row.fulfillment_kind)})),{
        status:String(order.status),simulation_outcome:order.simulation_outcome?String(order.simulation_outcome):null,
        shipping_snapshot:order.shipping_snapshot===true,shipping_address_present:order.shipping_address_present===true,
        actual_payment_record:order.actual_payment_record===true,existing_shipment:order.existing_shipment===true,
        owner_matches:order.owner_matches===true,
      })
      return {data:{order_id:id,...plan,shipping:order.shipping_snapshot?{
        province:String(order.province),city:String(order.city),carrier_name:String(order.carrier_name),service_name:String(order.service_name),
      }:null},readOnly:true as const}
    })
  } catch(error) {
    if(error&&typeof error==='object'&&'statusCode' in error&&error.statusCode===404)throw error
    throw createError({statusCode:503,statusMessage:'Fulfillment plan unavailable'})
  }
})
