import { defineEventHandler, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../utils/commerce-db'

/** Administrative counters only; no order addresses or payment credentials. */
export default defineEventHandler(async event => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const sql = useCommerceDb()
  const [counts] = await sql`
    SELECT
      COUNT(*) FILTER (WHERE h.state='held')::integer AS held_rows,
      COUNT(DISTINCT h.order_id) FILTER (
        WHERE h.state='held' AND h.expires_at<=now()
      )::integer AS expired_orders,
      COUNT(DISTINCT h.order_id) FILTER (
        WHERE h.state='held' AND h.expires_at<=now() AND
          EXISTS (SELECT 1 FROM commerce_payments p
            WHERE p.order_id=h.order_id AND p.status IN ('pending','verified'))
      )::integer AS payment_review_orders
    FROM commerce_live_order_holds h
  `
  return {
    data: {
      held_rows: Number(counts?.held_rows || 0),
      expired_orders: Number(counts?.expired_orders || 0),
      payment_review_orders: Number(counts?.payment_review_orders || 0),
      maintenance_enabled: process.env.DROPZONE_LIVE_ORDER_SWEEP_ENABLED === 'true',
      public_checkout_enabled: false,
      note: 'Counts do not authorize a release; payment reconciliation is required first.',
    },
  }
})
