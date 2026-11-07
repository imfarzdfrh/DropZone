import { createError, defineEventHandler, getRouterParam, setHeader } from 'h3'
import { requireAdmin } from '../../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../../utils/commerce-db'
import { requireOrderSandbox, sandboxOrderId } from '../../../../../../utils/sandbox-order'
import { sandboxQuoteForOrder } from '../../../../../../utils/sandbox-shipping'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  await requireAdmin(event)
  const id = sandboxOrderId(getRouterParam(event, 'id'))
  const sql = useCommerceDb()
  const [order] = await sql`
    SELECT o.id::text, o.status, o.subtotal_toman::text AS subtotal_toman,
      o.total_toman::text AS total_toman,
      o.shipping_toman::text AS shipping_toman,
      o.shipping_address->>'province' AS province,
      o.shipping_address->>'city' AS city,
      o.shipping_address->>'postal_code' AS postal_code
    FROM commerce_orders o
    JOIN commerce_sandbox_order_requests r ON r.order_id=o.id
    WHERE o.id=${id}::uuid
  `
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Sandbox order not found' })
  const [holds] = await sql`
    SELECT MIN(expires_at)::text AS expires_at,
      COUNT(*)::integer AS count,
      COUNT(*) FILTER (WHERE state='held' AND expires_at>now())::integer AS valid
    FROM commerce_sandbox_order_holds WHERE order_id=${id}::uuid
  `
  return {
    data: {
      order_id: id, status: String(order.status),
      province: order.province || null, city: order.city || null,
      postal_code: order.postal_code || null,
      requires_delivery: Boolean(order.province),
      subtotal_toman: String(order.subtotal_toman),
      total_toman: String(order.total_toman),
      shipping_toman: String(order.shipping_toman),
      stock_hold_expires_at: holds?.expires_at || null,
      stock_hold_valid: Number(holds?.count)>0 && holds?.count === holds?.valid,
      quote: await sandboxQuoteForOrder(sql, id),
      sandbox: true,
    },
    amountUnit: 'toman' as const, currency: 'IRT' as const,
  }
})
