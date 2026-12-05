import { defineEventHandler, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { dbError } from '../../../../utils/admin-validation'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  await requireAdmin(event)
  try {
    const rows = await useCommerceDb()`
      SELECT e.id::text AS id, e.order_id::text AS order_id,
        o.order_number::text AS order_number,e.event_type,e.held_units,
        e.created_at::text AS created_at
      FROM commerce_operational_order_events e
      JOIN commerce_orders o ON o.id=e.order_id
      ORDER BY e.created_at DESC,e.id DESC LIMIT 50
    `
    return { data: rows, limit: 50, payment_enabled: false as const }
  } catch (error) {
    dbError(error)
  }
})
