import { createError, defineEventHandler, getQuery, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { dbError } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

const STATUSES = ['pending_payment', 'paid', 'fulfilling', 'shipped', 'delivered', 'cancelled', 'refunded'] as const
const PAGE_SIZE = 15

// A read-only admin view of EXISTING orders. No customer checkout, payment,
// inventory reservation or status mutation is exposed by this route.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const query = getQuery(event)
  const pageValue = query.page
  if (pageValue !== undefined && (typeof pageValue !== 'string' || !/^[1-9][0-9]{0,3}$/.test(pageValue))) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid page' })
  }
  const page = pageValue ? Number(pageValue) : 1
  const status = query.status === undefined || query.status === '' ? null : query.status
  if (status !== null && (typeof status !== 'string' || !STATUSES.includes(status as typeof STATUSES[number]))) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid order status' })
  }
  if (query.q !== undefined && (typeof query.q !== 'string' || query.q.length > 100)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid search' })
  }
  const search = typeof query.q === 'string' ? query.q.trim() : ''
  const orderNumber = /^[1-9][0-9]{0,17}$/.test(search) ? search : null
  const offset = (page - 1) * PAGE_SIZE

  try {
    const sql = useCommerceDb()
    // Search is exact for order numbers and literal substring for emails;
    // wildcards supplied by a user must not become SQL wildcard operators.
    const [counts] = await sql`
      SELECT COUNT(*)::integer AS total
      FROM commerce_orders o
      JOIN commerce_customers c ON c.id = o.customer_id
      WHERE (${status}::text IS NULL OR o.status = ${status})
        AND (${search} = '' OR
          (${orderNumber}::text IS NOT NULL AND o.order_number::text = ${orderNumber})
          OR (${orderNumber}::text IS NULL AND position(lower(${search}) in lower(coalesce(c.email,''))) > 0))
    `
    const data = await sql`
      SELECT o.id::text AS id, o.order_number::text AS order_number, o.status,
        o.total_toman::text AS total_toman, o.created_at,
        c.full_name AS customer_name, c.email AS customer_email,
        (SELECT COALESCE(SUM(oi.quantity), 0)::integer
          FROM commerce_order_items oi WHERE oi.order_id = o.id) AS item_count
      FROM commerce_orders o
      JOIN commerce_customers c ON c.id = o.customer_id
      WHERE (${status}::text IS NULL OR o.status = ${status})
        AND (${search} = '' OR
          (${orderNumber}::text IS NOT NULL AND o.order_number::text = ${orderNumber})
          OR (${orderNumber}::text IS NULL AND position(lower(${search}) in lower(coalesce(c.email,''))) > 0))
      ORDER BY o.created_at DESC, o.order_number DESC
      LIMIT ${PAGE_SIZE} OFFSET ${offset}
    `
    const total = Number(counts?.total ?? 0)
    return {
      data: data.map(row => ({
        id: String(row.id), order_number: String(row.order_number),
        status: String(row.status), total_toman: String(row.total_toman),
        created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
        customer_name: row.customer_name ? String(row.customer_name) : null,
        customer_email: row.customer_email ? String(row.customer_email) : null,
        item_count: Number(row.item_count),
      })),
      pagination: { page, limit: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
      amountUnit: 'toman' as const,
      currency: 'IRT' as const,
      readOnly: true as const,
    }
  } catch (error) {
    dbError(error)
  }
})
