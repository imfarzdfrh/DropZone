import { defineEventHandler, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { dbError } from '../../../../utils/admin-validation'

/** Operational foundation only; no sandbox tables, writes or customer details. */
export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  await requireAdmin(event)
  try {
    const [counts] = await useCommerceDb()`
      SELECT COUNT(DISTINCT h.order_id) FILTER (WHERE h.state='held' AND o.status='pending_payment')::integer AS pending_orders,
        COUNT(*) FILTER (WHERE h.state='held' AND o.status='pending_payment')::integer AS held_rows,
        COALESCE(SUM(h.quantity) FILTER (WHERE h.state='held' AND o.status='pending_payment'),0)::text AS held_units,
        COUNT(DISTINCT h.order_id) FILTER (WHERE h.state='held' AND o.status='pending_payment'
          AND h.expires_at<=clock_timestamp())::integer AS expired_orders,
        COUNT(DISTINCT h.order_id) FILTER (WHERE h.state='held' AND o.status<>'pending_payment')::integer AS inconsistent_orders
      FROM commerce_operational_order_holds h
      JOIN commerce_operational_order_requests r ON r.order_id=h.order_id
      JOIN commerce_orders o ON o.id=h.order_id
    `
    return {
      data: {
        pending_orders: Number(counts?.pending_orders || 0),
        held_rows: Number(counts?.held_rows || 0),
        held_units: String(counts?.held_units || '0'),
        expired_orders: Number(counts?.expired_orders || 0),
        inconsistent_orders: Number(counts?.inconsistent_orders || 0),
        sweeper_configured: process.env.DROPZONE_INTERNAL_SWEEPER_ENABLED === 'true' &&
          /^[\x21-\x7e]{32,512}$/.test(process.env.DROPZONE_INTERNAL_SWEEPER_SECRET || ''),
        public_checkout_enabled: false as const,
        payment_enabled: false as const,
      },
    }
  } catch (error) {
    dbError(error)
  }
})
