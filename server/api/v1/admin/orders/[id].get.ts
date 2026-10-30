import { createError, defineEventHandler, getRouterParam, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { dbError } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Order detail is admin-only and read-only. Never return payment credentials,
// shipping_address JSON, other sensitive customer fields or mutable controls.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const id = getRouterParam(event, 'id')
  if (!id || !UUID.test(id)) throw createError({ statusCode: 400, statusMessage: 'Invalid order ID' })

  try {
    const sql = useCommerceDb()
    const [order] = await sql`
      SELECT o.id::text AS id, o.order_number::text AS order_number,
        o.status, o.subtotal_toman::text AS subtotal_toman,
        o.shipping_toman::text AS shipping_toman,
        o.discount_toman::text AS discount_toman,
        o.total_toman::text AS total_toman,
        o.created_at, o.updated_at,
        c.full_name AS customer_name, c.email AS customer_email,
        c.phone AS customer_phone
      FROM commerce_orders o
      JOIN commerce_customers c ON c.id = o.customer_id
      WHERE o.id = ${id}::uuid
      LIMIT 1
    `
    if (!order) throw createError({ statusCode: 404, statusMessage: 'Order not found' })
    const items = await sql`
      SELECT oi.sku_snapshot AS sku, oi.title_snapshot AS title, oi.quantity,
        oi.unit_price_toman::text AS unit_price_toman,
        oi.line_total_toman::text AS line_total_toman
      FROM commerce_order_items oi
      WHERE oi.order_id = ${id}::uuid
      ORDER BY oi.id
    `
    return {
      data: {
        id: String(order.id), order_number: String(order.order_number), status: String(order.status),
        subtotal_toman: String(order.subtotal_toman), shipping_toman: String(order.shipping_toman),
        discount_toman: String(order.discount_toman), total_toman: String(order.total_toman),
        created_at: order.created_at instanceof Date ? order.created_at.toISOString() : String(order.created_at),
        updated_at: order.updated_at instanceof Date ? order.updated_at.toISOString() : String(order.updated_at),
        customer: { name: order.customer_name ? String(order.customer_name) : null,
          email: order.customer_email ? String(order.customer_email) : null,
          phone: order.customer_phone ? String(order.customer_phone) : null },
        items: items.map(item => ({
          sku: String(item.sku), title: String(item.title), quantity: Number(item.quantity),
          unit_price_toman: String(item.unit_price_toman),
          line_total_toman: String(item.line_total_toman),
        })),
      },
      amountUnit: 'toman' as const, currency: 'IRT' as const, readOnly: true as const,
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error && error.statusCode === 404) throw error
    dbError(error)
  }
})
