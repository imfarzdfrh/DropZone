import { createError } from 'h3'
import type postgres from 'postgres'

type Tx = postgres.TransactionSql
type Db = postgres.Sql | postgres.TransactionSql
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const MONEY = /^(0|[1-9][0-9]{0,7})$/

export function shippingQuoteId(input: unknown): string {
  if (typeof input !== 'string' || !UUID.test(input))
    throw createError({ statusCode: 400, statusMessage: 'Invalid shipping quote ID' })
  return input
}
export function shippingFee(input: unknown): string {
  if (typeof input !== 'string' || !MONEY.test(input) || BigInt(input) > 10000000n)
    throw createError({ statusCode: 400, statusMessage: 'Expected shipping fee between 0 and 10000000 toman' })
  return input
}
export function shippingText(input: unknown, name: string, min: number, max: number): string {
  if (typeof input !== 'string' || input.trim().length < min || input.trim().length > max)
    throw createError({ statusCode: 400, statusMessage: 'Invalid ' + name })
  return input.trim()
}
export async function sandboxQuoteForOrder(sql: Db, orderId: string) {
  const [q] = await sql`
    SELECT id::text AS id, version, carrier_name, source_reference,
      fee_toman::text AS fee_toman, status,
      created_at::text AS created_at,
      expires_at::text AS expires_at,
      accepted_at::text AS accepted_at,
      (expires_at <= now()) AS expired
    FROM commerce_sandbox_shipping_quotes
    WHERE order_id = ${orderId}::uuid AND status IN ('offered', 'accepted')
    ORDER BY version DESC LIMIT 1
  `
  return q ? {
    id: String(q.id),
    version: Number(q.version),
    carrier_name: String(q.carrier_name),
    source_reference: String(q.source_reference),
    fee_toman: String(q.fee_toman),
    status: String(q.status),
    expired: Boolean(q.expired),
    expires_at: String(q.expires_at),
    created_at: String(q.created_at),
    accepted_at: q.accepted_at ? String(q.accepted_at) : null,
  } : null
}

export async function issueSandboxShippingQuote(
  tx: Tx, orderId: string, adminId: string, fee: string, carrier: string, reference: string,
) {
  // Lock the order first: customer acceptance/cancellation follows the same order.
  const [order] = await tx`
    SELECT o.id::text, o.status, o.shipping_address
    FROM commerce_orders o
    JOIN commerce_sandbox_order_requests r ON r.order_id = o.id
    WHERE o.id = ${orderId}::uuid FOR UPDATE OF o
  `
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Sandbox order not found' })
  if (order.status !== 'pending_payment' || !order.shipping_address)
    throw createError({ statusCode: 409, statusMessage: 'Only pending physical sandbox orders may be quoted' })

  const [holds] = await tx`
    SELECT COUNT(*)::integer AS count, COUNT(*) FILTER (
      WHERE state='held' AND expires_at>now()
    )::integer AS valid
    FROM commerce_sandbox_order_holds WHERE order_id=${orderId}::uuid
  `
  if (!Number(holds?.count || 0) || Number(holds?.count) !== Number(holds?.valid))
    throw createError({ statusCode: 409, statusMessage: 'Order reservation has expired or is unavailable' })

  const [last] = await tx`
    SELECT COALESCE(MAX(version), 0)::integer AS version
    FROM commerce_sandbox_shipping_quotes WHERE order_id=${orderId}::uuid
  `
  const current = await sandboxQuoteForOrder(tx, orderId)
  if (current?.status === 'accepted') {
    throw createError({ statusCode: 409, statusMessage: 'Accepted shipping amount cannot be replaced' })
  }
  if (Number(last?.version) >= 1000)
    throw createError({ statusCode: 409, statusMessage: 'Shipping quote revision limit reached' })
  if (current) await tx`
    UPDATE commerce_sandbox_shipping_quotes SET status='superseded'
    WHERE id=${current.id}::uuid AND status='offered'
  `
  const [created] = await tx`
    INSERT INTO commerce_sandbox_shipping_quotes
      (order_id, version, carrier_name, source_reference,
       fee_toman, quoted_by_admin, expires_at)
    VALUES (${orderId}::uuid, ${Number(last?.version || 0) + 1},
      ${carrier}, ${reference}, ${fee}::bigint,
      ${adminId}::uuid, now() + interval '15 minutes')
    RETURNING id::text AS id
  `
  if (!created) throw createError({ statusCode: 503, statusMessage: 'Could not issue sandbox shipping quote' })
  return { ...(await sandboxQuoteForOrder(tx, orderId)), id: String(created.id), sandbox: true, paymentVerified: false }
}

export async function acceptSandboxShippingQuote(
  tx: Tx, orderId: string, customerId: string, quoteId: string, expectedFee: string,
) {
  const [order] = await tx`
    SELECT o.id::text, o.status, o.shipping_address,
      o.subtotal_toman::text AS subtotal, o.discount_toman::text AS discount
    FROM commerce_orders o
    JOIN commerce_sandbox_order_requests r ON r.order_id=o.id
    WHERE o.id=${orderId}::uuid AND o.customer_id=${customerId}::uuid
    FOR UPDATE OF o
  `
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Sandbox order not found' })
  if (order.status !== 'pending_payment' || !order.shipping_address)
    throw createError({ statusCode: 409, statusMessage: 'Shipping can only be accepted for pending physical orders' })
  const [q] = await tx`
    SELECT id::text AS id, fee_toman::text AS fee, status, (expires_at>now()) AS valid
    FROM commerce_sandbox_shipping_quotes
    WHERE id=${quoteId}::uuid AND order_id=${orderId}::uuid FOR UPDATE
  `
  if (!q || q.fee !== expectedFee || q.status !== 'offered' || !q.valid)
    throw createError({ statusCode: 409, statusMessage: 'Shipping quote is stale, expired or has changed' })
  const [holds] = await tx`
    SELECT COUNT(*)::integer AS count,
      COUNT(*) FILTER (WHERE state='held' AND expires_at>now())::integer AS valid
    FROM commerce_sandbox_order_holds WHERE order_id=${orderId}::uuid
  `
  if (!Number(holds?.count || 0) || Number(holds?.count) !== Number(holds?.valid))
    throw createError({ statusCode: 409, statusMessage: 'Stock reservation expired before shipping acceptance' })
  await tx`
    UPDATE commerce_sandbox_shipping_quotes
    SET status='accepted', accepted_at=now()
    WHERE id=${quoteId}::uuid AND status='offered'
  `
  const total = BigInt(String(order.subtotal)) + BigInt(expectedFee) - BigInt(String(order.discount))
  if (total < 0n) throw createError({ statusCode: 409, statusMessage: 'Invalid order total' })
  await tx`
    UPDATE commerce_orders
    SET shipping_toman=${expectedFee}::bigint, total_toman=${total.toString()}::bigint,
      updated_at=now()
    WHERE id=${orderId}::uuid
  `
  return {
    order_id: orderId, quote_id: quoteId, shipping_toman: expectedFee,
    total_toman: total.toString(), accepted: true,
    sandbox: true, paymentVerified: false,
  }
}

/** Manual sandbox maintenance. Every expired order releases ALL holds atomically. */
export async function expireSandboxHolds(sql: postgres.Sql) {
  const candidates = await sql`
    SELECT DISTINCT h.order_id::text AS id
    FROM commerce_sandbox_order_holds h
    JOIN commerce_orders o ON o.id=h.order_id
    WHERE o.status='pending_payment' AND h.state='held' AND h.expires_at<=now()
    ORDER BY id LIMIT 50
  `
  let releasedOrders = 0
  for (const row of candidates) {
    const released = await sql.begin(async tx => {
      const [order] = await tx`
        SELECT id FROM commerce_orders WHERE id=${String(row.id)}::uuid
          AND status='pending_payment' FOR UPDATE
      `
      if (!order) return false
      const holds = await tx`
        SELECT h.variant_id::text AS variant_id, h.quantity
        FROM commerce_sandbox_order_holds h
        JOIN commerce_product_variants v ON v.id=h.variant_id
        WHERE h.order_id=${String(row.id)}::uuid AND h.state='held'
        ORDER BY v.id FOR UPDATE OF v, h
      `
      if (!holds.length) return false
      const [expired] = await tx`
        SELECT COUNT(*)::integer AS count
        FROM commerce_sandbox_order_holds
        WHERE order_id=${String(row.id)}::uuid AND state='held' AND expires_at<=now()
      `
      if (!Number(expired?.count)) return false
      for (const hold of holds) {
        const [updated] = await tx`
          UPDATE commerce_product_variants
          SET stock_reserved=stock_reserved-${Number(hold.quantity)}, updated_at=now()
          WHERE id=${String(hold.variant_id)}::uuid
            AND stock_reserved>=${Number(hold.quantity)}
          RETURNING id
        `
        if (!updated) throw createError({ statusCode: 409, statusMessage: 'Reservation inconsistency; no stock was released' })
      }
      await tx`
        UPDATE commerce_sandbox_order_holds SET state='released', settled_at=now()
        WHERE order_id=${String(row.id)}::uuid AND state='held'
      `
      await tx`
        UPDATE commerce_orders SET status='cancelled', updated_at=now()
        WHERE id=${String(row.id)}::uuid AND status='pending_payment'
      `
      return true
    })
    if (released) releasedOrders += 1
  }
  return { expired_orders: releasedOrders, examined: candidates.length, sandbox: true }
}
