import { createError, defineEventHandler, getRouterParam, setHeader } from 'h3'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer } from '../../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../utils/operational-order'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  const id = operationalOrderId(getRouterParam(event, 'id'))
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  return sql.begin(async tx => {
    await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
    const [order] = await tx`
      SELECT o.id::text AS id,o.order_number::text AS order_number,o.status,
        o.subtotal_toman::text AS subtotal_toman,o.shipping_toman::text AS shipping_toman,
        o.total_toman::text AS total_toman
      FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id
      WHERE o.id=${id}::uuid AND o.customer_id=${customer.id}::uuid AND r.customer_id=${customer.id}::uuid
    `
    if (!order) throw createError({ statusCode:404,statusMessage:'Operational draft not found' })
    const items = await tx`
      SELECT sku_snapshot AS sku,title_snapshot AS title,quantity,line_total_toman::text AS line_total_toman
      FROM commerce_order_items WHERE order_id=${id}::uuid ORDER BY id
    `
    const [holds] = await tx`
      SELECT MIN(expires_at)::text AS expires_at,COUNT(*)::integer AS count,
        COUNT(*) FILTER (WHERE state='held' AND expires_at>clock_timestamp())::integer AS valid,
        clock_timestamp()::text AS server_now
      FROM commerce_operational_order_holds WHERE order_id=${id}::uuid
    `
    const [shipping] = await tx`
      SELECT province,city,carrier_name,service_name,fee_toman::text AS fee_toman
      FROM commerce_operational_order_shipping WHERE order_id=${id}::uuid
    `
    return { data: { ...order,items,shipping:shipping || null,
      expires_at:holds?.expires_at || null,server_now:holds?.server_now,
      hold_valid:order.status==='pending_payment' && Number(holds?.count)>0 &&
        holds?.count===holds?.valid && holds?.count===items.length,
      payment_enabled:false as const },sandbox_harness:true as const }
  })
})
