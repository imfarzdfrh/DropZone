import { createError } from 'h3'
import type postgres from 'postgres'

/**
 * Fail-closed release engine for hypothetical *future* live orders.
 * No code in this module creates orders, starts payment or reserves stock.
 *
 * A payment verifier MUST take the commerce_orders row lock and examine
 * order status + reservation state before ever treating payment as captured.
 */
export async function sweepExpiredLiveHolds(sql: postgres.Sql, adminId: string, limit = 30) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid expiry sweep limit' })
  }

  const candidates = await sql`
    SELECT DISTINCT h.order_id::text AS id
    FROM commerce_live_order_holds h
    JOIN commerce_orders o ON o.id=h.order_id
    JOIN commerce_live_order_requests r ON r.order_id=o.id
    WHERE o.status='pending_payment' AND h.state='held'
      AND h.expires_at<=now()
    ORDER BY id LIMIT ${limit}
  `
  let cancelled = 0
  let paymentProtected = 0
  let noLongerEligible = 0

  for (const row of candidates) {
    const outcome = await sql.begin(async tx => {
      // Lock order before holds and variants. Payment verification must do
      // the same to prevent expiry/payment races.
      const [order] = await tx`
        SELECT o.id
        FROM commerce_orders o
        JOIN commerce_live_order_requests r ON r.order_id=o.id
        WHERE o.id=${String(row.id)}::uuid AND o.status='pending_payment'
        FOR UPDATE OF o
      `
      if (!order) return 'ineligible' as const

      // Never auto-cancel if there may be an in-flight or confirmed payment.
      // This is deliberately conservative; an operator must reconcile first.
      const [payment] = await tx`
        SELECT EXISTS (
          SELECT 1 FROM commerce_payments
          WHERE order_id=${String(row.id)}::uuid
            AND status IN ('pending', 'verified')
        ) AS unsafe
      `
      if (!payment || payment.unsafe) {
        if (payment?.unsafe) await tx`
          INSERT INTO commerce_live_order_events
            (order_id,event_type,actor_type,actor_admin_id,detail)
          VALUES (${String(row.id)}::uuid,'payment_reconciliation_hold',
            'admin',${adminId}::uuid,'{}'::jsonb)
        `
        return 'payment-protected' as const
      }

      const holds = await tx`
        SELECT h.variant_id::text AS variant_id, h.quantity,
          h.expires_at<=now() AS expired
        FROM commerce_live_order_holds h
        JOIN commerce_product_variants v ON v.id=h.variant_id
        WHERE h.order_id=${String(row.id)}::uuid AND h.state='held'
        ORDER BY v.id
        FOR UPDATE OF v, h
      `
      if (!holds.length || !holds.some(h => h.expired)) {
        return 'ineligible' as const
      }

      // Any expired line invalidates the entire unpaid order. Return ALL held
      // quantities atomically, not just the line whose deadline first passed.
      for (const hold of holds) {
        const quantity = Number(hold.quantity)
        const [updated] = await tx`
          UPDATE commerce_product_variants
          SET stock_reserved=stock_reserved-${quantity}, updated_at=now()
          WHERE id=${String(hold.variant_id)}::uuid
            AND stock_reserved>=${quantity}
          RETURNING id
        `
        if (!updated) {
          throw createError({
            statusCode: 409,
            statusMessage: 'Inventory reservation mismatch: manual reconciliation required',
          })
        }
      }
      const changed = await tx`
        UPDATE commerce_live_order_holds
        SET state='released',settled_at=now()
        WHERE order_id=${String(row.id)}::uuid AND state='held'
        RETURNING variant_id
      `
      if (changed.length !== holds.length) {
        throw createError({ statusCode: 409, statusMessage: 'Reservation release conflict' })
      }
      const [closed] = await tx`
        UPDATE commerce_orders
        SET status='cancelled',updated_at=now()
        WHERE id=${String(row.id)}::uuid AND status='pending_payment'
        RETURNING id
      `
      if (!closed) {
        throw createError({ statusCode: 409, statusMessage: 'Order changed during expiration' })
      }
      await tx`
        INSERT INTO commerce_live_order_events
          (order_id,event_type,actor_type,actor_admin_id,detail)
        VALUES (${String(row.id)}::uuid,'hold_expired','admin',
          ${adminId}::uuid,${tx.json({ hold_count: holds.length })}::jsonb)
      `
      return 'cancelled' as const
    })
    if (outcome === 'cancelled') cancelled += 1
    else if (outcome === 'payment-protected') paymentProtected += 1
    else noLongerEligible += 1
  }
  return {
    examined: candidates.length,
    cancelled,
    payment_review_required: paymentProtected,
    skipped: noLongerEligible,
    remaining_possible: candidates.length === limit,
    payment_verified: false,
    order_created: false,
  }
}
