import { createError, defineEventHandler, getRouterParam, setHeader } from 'h3'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer } from '../../../../utils/customer-auth'
import { requireOrderSandbox, sandboxOrderId } from '../../../../utils/sandbox-order'
import { sandboxQuoteForOrder } from '../../../../utils/sandbox-shipping'

// Sandbox-only confirmation read. Ownership is always derived from the session.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  const id = sandboxOrderId(getRouterParam(event, 'id'))
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const [order] = await sql`
    SELECT o.id::text AS id, o.order_number::text AS order_number, o.status,
      o.subtotal_toman::text AS subtotal_toman,
      o.shipping_toman::text AS shipping_toman,
      o.discount_toman::text AS discount_toman,
      o.total_toman::text AS total_toman,
      o.shipping_address, o.created_at, o.updated_at
    FROM commerce_orders o
    JOIN commerce_sandbox_order_requests r ON r.order_id = o.id
    WHERE o.id = ${id}::uuid AND o.customer_id = ${customer.id}::uuid
    LIMIT 1
  `
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Sandbox order not found' })
  const items = await sql`
    SELECT sku_snapshot AS sku, title_snapshot AS title, quantity,
      unit_price_toman::text AS unit_price_toman,
      line_total_toman::text AS line_total_toman
    FROM commerce_order_items
    WHERE order_id = ${id}::uuid
    ORDER BY id
  `
  const quote = order.shipping_address ? await sandboxQuoteForOrder(sql, id) : null
  const [holds] = await sql`
    SELECT MIN(expires_at)::text AS expires_at,
      COUNT(*)::integer AS count,
      COUNT(*) FILTER (WHERE state='held' AND expires_at>now())::integer AS valid
    FROM commerce_sandbox_order_holds WHERE order_id=${id}::uuid
  `
  const [payment] = await sql`
    SELECT provider, status FROM commerce_payments
    WHERE order_id = ${id}::uuid
    ORDER BY created_at DESC LIMIT 1
  `
  return {
    data: {
      id: String(order.id),
      order_number: String(order.order_number),
      status: String(order.status),
      subtotal_toman: String(order.subtotal_toman),
      shipping_toman: String(order.shipping_toman),
      discount_toman: String(order.discount_toman),
      total_toman: String(order.total_toman),
      shipping_address: order.shipping_address,
      shipping_quote_pending: order.shipping_address !== null &&
        (!quote || quote.status !== 'accepted' || quote.expired),
      shipping_quote: quote,
      stock_hold_expires_at: holds?.expires_at || null,
      stock_hold_valid: Number(holds?.count)>0 && holds?.count===holds?.valid,
      created_at: order.created_at instanceof Date ? order.created_at.toISOString() : String(order.created_at),
      updated_at: order.updated_at instanceof Date ? order.updated_at.toISOString() : String(order.updated_at),
      items: items.map(row => ({
        sku: String(row.sku),
        title: String(row.title),
        quantity: Number(row.quantity),
        unit_price_toman: String(row.unit_price_toman),
        line_total_toman: String(row.line_total_toman),
      })),
      payment: payment ? {
        provider: String(payment.provider),
        status: String(payment.status),
        verified: false,
      } : null,
      payment_verified: false,
      sandbox: true,
    },
    currency: 'IRT' as const,
    amountUnit: 'toman' as const,
  }
})
