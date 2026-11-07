import { createError } from 'h3'
import type postgres from 'postgres'

type Tx = postgres.TransactionSql

/** Fixed 30-minute expiry from order creation; never trust a client-supplied deadline. */
export const SANDBOX_HOLD_TTL_MINUTES = 30

/**
 * Expire outstanding sandbox reservations in a single database transaction.
 * All orders and variants are locked; SKIP LOCKED avoids blocking a concurrent
 * legitimate settlement. A corrupt hold aborts the entire batch rather than
 * silently losing reserved stock.
 *
 * Caller MUST enforce sandbox guard + admin auth + same Origin before invoking.
 * No public route or automated background worker is installed by this module.
 */
export async function expireSandboxOrderHolds(tx: Tx, limit: number) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid expiry batch limit' })
  }
  const orders = await tx`
    SELECT o.id::text AS id
    FROM commerce_orders o
    JOIN commerce_sandbox_order_requests r ON r.order_id = o.id
    WHERE o.status = 'pending_payment'
      AND o.created_at <= now() - interval '30 minutes'
    ORDER BY o.created_at, o.id
    LIMIT ${limit}
    FOR UPDATE OF o SKIP LOCKED
  `
  let releasedUnits = 0
  let releasedLines = 0
  for (const order of orders) {
    const orderId = String(order.id)
    // Lock variants in a stable order to match the other sandbox settlement flow.
    const lines = await tx`
      SELECT h.variant_id::text AS variant_id, h.quantity, h.state
      FROM commerce_sandbox_order_holds h
      JOIN commerce_product_variants v ON v.id = h.variant_id
      WHERE h.order_id = ${orderId}::uuid
      ORDER BY v.id
      FOR UPDATE OF v, h
    `
    if (!lines.length || lines.some(line => line.state !== 'held')) {
      throw createError({ statusCode: 409, statusMessage: 'Inconsistent sandbox hold; cleanup aborted' })
    }
    let totalUnits = 0
    for (const line of lines) {
      const quantity = Number(line.quantity)
      const [released] = await tx`
        UPDATE commerce_product_variants
        SET stock_reserved = stock_reserved - ${quantity}, updated_at = now()
        WHERE id = ${String(line.variant_id)}::uuid AND stock_reserved >= ${quantity}
        RETURNING id
      `
      if (!released) throw createError({ statusCode: 409, statusMessage: 'Reservation mismatch; cleanup aborted' })
      totalUnits += quantity
    }
    const affected = await tx`
      UPDATE commerce_sandbox_order_holds
      SET state = 'released', settled_at = now()
      WHERE order_id = ${orderId}::uuid AND state = 'held'
      RETURNING variant_id
    `
    if (affected.length !== lines.length) {
      throw createError({ statusCode: 409, statusMessage: 'Hold changed during cleanup' })
    }
    const changed = await tx`
      UPDATE commerce_orders SET status = 'cancelled', updated_at = now()
      WHERE id = ${orderId}::uuid AND status = 'pending_payment'
      RETURNING id
    `
    if (changed.length !== 1) {
      throw createError({ statusCode: 409, statusMessage: 'Order changed during cleanup' })
    }
    await tx`
      INSERT INTO commerce_sandbox_order_expirations (order_id, released_units, released_lines)
      VALUES (${orderId}::uuid, ${totalUnits}, ${lines.length})
    `
    releasedUnits += totalUnits
    releasedLines += lines.length
  }
  return { expired_orders: orders.length, released_units: releasedUnits, released_lines: releasedLines, sandbox: true }
}
