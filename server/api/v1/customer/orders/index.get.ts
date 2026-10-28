import { createError, defineEventHandler, getQuery } from 'h3'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { authNoStore, requireAuthEnabled, requireCustomer } from '../../../../utils/customer-auth'

// Order history is read-only. No checkout, payment or status mutation is exposed here.
const PAGE_SIZE = 10
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const pageValue = getQuery(event).page
  if (pageValue !== undefined &&
      (typeof pageValue !== 'string' || !/^[1-9][0-9]{0,3}$/.test(pageValue))) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid page' })
  }
  const page = pageValue ? Number(pageValue) : 1
  const offset = (page - 1) * PAGE_SIZE

  // Every query is scoped by the authenticated session owner, never a customer ID from the URL.
  const [summary] = await sql`
    SELECT COUNT(*)::integer AS total,
      COUNT(*) FILTER (WHERE status IN ('pending_payment','paid','fulfilling','shipped'))::integer AS in_progress,
      COUNT(*) FILTER (WHERE status = 'delivered')::integer AS completed
    FROM commerce_orders WHERE customer_id = ${customer.id}::uuid
  `
  const rows = await sql`
    SELECT o.id::text AS id, o.order_number::text AS order_number,
      o.status, o.subtotal_toman::text AS subtotal_toman,
      o.shipping_toman::text AS shipping_toman,
      o.discount_toman::text AS discount_toman,
      o.total_toman::text AS total_toman,
      o.created_at, o.updated_at,
      COALESCE(lines.items, '[]'::json) AS items
    FROM commerce_orders o
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object(
        'sku', oi.sku_snapshot,
        'title', oi.title_snapshot,
        'quantity', oi.quantity,
        'unit_price_toman', oi.unit_price_toman::text,
        'line_total_toman', oi.line_total_toman::text
      ) ORDER BY oi.id) AS items
      FROM commerce_order_items oi WHERE oi.order_id = o.id
    ) lines ON true
    WHERE o.customer_id = ${customer.id}::uuid
    ORDER BY o.created_at DESC, o.order_number DESC
    LIMIT ${PAGE_SIZE} OFFSET ${offset}
  `
  return {
    data: rows.map((row) => ({
      id: String(row.id),
      order_number: String(row.order_number),
      status: String(row.status),
      subtotal_toman: String(row.subtotal_toman),
      shipping_toman: String(row.shipping_toman),
      discount_toman: String(row.discount_toman),
      total_toman: String(row.total_toman),
      created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      updated_at: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
      items: row.items,
    })),
    summary: {
      total: Number(summary?.total ?? 0),
      in_progress: Number(summary?.in_progress ?? 0),
      completed: Number(summary?.completed ?? 0),
    },
    pagination: {
      page, limit: PAGE_SIZE, total: Number(summary?.total ?? 0),
      totalPages: Math.ceil(Number(summary?.total ?? 0) / PAGE_SIZE),
    },
    amountUnit: 'toman' as const,
    currency: 'IRT' as const,
    checkoutEnabled: false as const,
  }
})
