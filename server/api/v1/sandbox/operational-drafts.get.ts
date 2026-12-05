import { defineEventHandler, setHeader } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer } from '../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../utils/sandbox-order'

/** Recover recent drafts after a lost response; never list another owner. */
export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const rows = await sql`
    SELECT o.id::text AS id,o.order_number::text AS order_number,o.status,
      o.total_toman::text AS total_toman
    FROM commerce_operational_order_requests r
    JOIN commerce_orders o ON o.id=r.order_id
    WHERE r.customer_id=${customer.id}::uuid AND o.customer_id=${customer.id}::uuid
    ORDER BY r.created_at DESC,o.id DESC LIMIT 10
  `
  return { data: rows, sandbox_harness: true as const, payment_enabled: false as const }
})
