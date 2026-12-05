import { createError } from 'h3'
import type postgres from 'postgres'
import { catalogApprovalSnapshot, latestCatalogApproval } from './catalog-approval'

type Tx = postgres.TransactionSql
type Sql = postgres.Sql
const KEY = /^[A-Za-z0-9_-]{16,72}$/
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const MONEY = /^[1-9][0-9]{0,17}$/
const MAX_LINES = 30

export function operationalRequestKey(value: unknown): string {
  if (typeof value !== 'string' || !KEY.test(value))
    throw createError({ statusCode: 400, statusMessage: 'Invalid order request key' })
  return value
}
export function operationalExpectedSubtotal(value: unknown): string {
  if (typeof value !== 'string' || !MONEY.test(value) ||
      BigInt(value) > 900000000000000000n)
    throw createError({ statusCode: 400, statusMessage: 'Expected subtotal must be integer toman' })
  return value
}
export function operationalOrderId(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value))
    throw createError({ statusCode: 400, statusMessage: 'Invalid order ID' })
  return value
}

/**
 * Production-shaped order foundation, deliberately NOT exposed to storefront
 * or production HTTP routes. Only the disposable-db sandbox harness invokes it.
 * Digital-only until an actual shipping quote provider is integrated.
 *
 * Locks customer + cart + product rows + every variant of each selected product
 * so approval fingerprints, quantities and prices cannot race with edits.
 * All writes are atomic, idempotent and maintain stock_reserved invariants.
 */
export async function createOperationalDraft(
  tx: Tx, customerId: string, key: string, expected: string,
) {
  const [customer] = await tx`
    SELECT c.id::text AS id, cc.email_verified_at IS NOT NULL AS verified
    FROM commerce_customers c
    JOIN commerce_customer_credentials cc ON cc.customer_id = c.id
    WHERE c.id=${customerId}::uuid FOR UPDATE OF c
  `
  if (!customer) throw createError({ statusCode: 401, statusMessage: 'Customer account unavailable' })
  if (!customer.verified) throw createError({ statusCode: 409, statusMessage: 'Email verification is required' })

  const [previous] = await tx`
    SELECT r.expected_subtotal_toman::text AS subtotal,
      o.id::text AS id, o.order_number::text AS number, o.status,
      (SELECT MIN(h.expires_at)::text FROM commerce_operational_order_holds h
        WHERE h.order_id=o.id) AS expires_at
    FROM commerce_operational_order_requests r
    JOIN commerce_orders o ON o.id=r.order_id
    WHERE r.customer_id=${customerId}::uuid AND r.request_key=${key}
  `
  const [cart] = await tx`
    SELECT id::text AS id FROM commerce_cart_sessions
    WHERE customer_id=${customerId}::uuid FOR UPDATE
  `
  if (previous) {
    if (String(previous.subtotal) !== expected)
      throw createError({ statusCode: 409, statusMessage: 'Order request key reused with a different subtotal' })
    if (cart) {
      const [remaining] = await tx`
        SELECT COUNT(*)::integer AS count FROM commerce_cart_items
        WHERE cart_id=${String(cart.id)}::uuid
      `
      if (Number(remaining?.count) > 0)
        throw createError({ statusCode: 409, statusMessage: 'Order request key reused with a new cart' })
    }
    return {
      id: String(previous.id), order_number: String(previous.number),
      status: String(previous.status), subtotal_toman: expected,
      expires_at: String(previous.expires_at), replayed: true,
      payment_enabled: false as const,
    }
  }
  if (!cart) throw createError({ statusCode: 409, statusMessage: 'Cart is empty' })

  // Lock product rows and ALL their variants before checking approval snapshot.
  // Canonical order avoids cross-customer deadlock on multi-item carts.
  await tx`
    SELECT p.id FROM commerce_products p
    WHERE p.id IN (
      SELECT v.product_id FROM commerce_cart_items ci
      JOIN commerce_product_variants v ON v.id=ci.variant_id
      WHERE ci.cart_id=${String(cart.id)}::uuid
    )
    ORDER BY p.id FOR SHARE OF p
  `
  await tx`
    SELECT v.id FROM commerce_product_variants v
    WHERE v.product_id IN (
      SELECT v2.product_id FROM commerce_cart_items ci
      JOIN commerce_product_variants v2 ON v2.id=ci.variant_id
      WHERE ci.cart_id=${String(cart.id)}::uuid
    )
    ORDER BY v.id FOR UPDATE OF v
  `
  const lines = await tx`
    SELECT ci.variant_id::text AS variant_id, ci.quantity,
      v.product_id::text AS product_id, v.sku, v.title AS variant_title,
      v.is_active, v.price_toman::text AS regular_toman,
      v.sale_price_toman::text AS sale_toman,
      v.stock_on_hand, v.stock_reserved,
      p.title_fa AS product_title, p.kind, p.status AS product_status,
      c.is_active AS category_active
    FROM commerce_cart_items ci
    JOIN commerce_product_variants v ON v.id=ci.variant_id
    JOIN commerce_products p ON p.id=v.product_id
    JOIN commerce_categories c ON c.id=p.category_id
    WHERE ci.cart_id=${String(cart.id)}::uuid ORDER BY v.id
  `
  if (!lines.length || lines.length > MAX_LINES)
    throw createError({ statusCode: 409, statusMessage: 'Empty or oversized cart' })
  if (lines.some(row => row.kind === 'physical'))
    throw createError({ statusCode: 409, statusMessage: 'Physical shipping quote is not connected; order blocked' })
  if (lines.some(row => !row.is_active || row.product_status !== 'active' || !row.category_active))
    throw createError({ statusCode: 409, statusMessage: 'Cart contains inactive products' })

  const approvalChecked = new Set<string>()
  for (const row of lines) {
    const id = String(row.product_id)
    if (approvalChecked.has(id)) continue
    const snapshot = await catalogApprovalSnapshot(tx, id)
    const approval = await latestCatalogApproval(tx, id, snapshot.fingerprint)
    if (!snapshot.ready_for_review || approval.status !== 'approved')
      throw createError({ statusCode: 409, statusMessage: 'Seller approval missing, expired or product incomplete' })
    approvalChecked.add(id)
  }

  let subtotal = 0n
  const snapshots = lines.map(row => {
    const qty = Number(row.quantity)
    const available = Number(row.stock_on_hand) - Number(row.stock_reserved)
    const regular = BigInt(String(row.regular_toman))
    const sale = row.sale_toman === null ? null : BigInt(String(row.sale_toman))
    const unit = sale !== null && sale < regular ? sale : regular
    if (qty < 1 || qty > 20 || qty > available)
      throw createError({ statusCode: 409, statusMessage: 'Insufficient available stock' })
    if (unit <= 0n) throw createError({ statusCode: 409, statusMessage: 'Item has no verified price' })
    const total = unit * BigInt(qty)
    subtotal += total
    return {
      id: String(row.variant_id), sku: String(row.sku),
      title: String(row.product_title) + ' · ' + String(row.variant_title),
      quantity: qty, unit: unit.toString(), total: total.toString(),
    }
  })
  if (subtotal > 900000000000000000n || subtotal.toString() !== expected)
    throw createError({ statusCode: 409, statusMessage: 'Cart prices changed; review again' })

  // Use one database clock value after validation and lock acquisition.
  const [deadline] = await tx`SELECT clock_timestamp()::text AS created_at`
  if (!deadline) throw createError({ statusCode: 503, statusMessage: 'Reservation clock unavailable' })
  const holdCreatedAt = String(deadline.created_at)
  const [order] = await tx`
    INSERT INTO commerce_orders
      (customer_id,status,subtotal_toman,shipping_toman,discount_toman,total_toman)
    VALUES (${customerId}::uuid,'pending_payment',${expected}::bigint,0,0,${expected}::bigint)
    RETURNING id::text AS id,order_number::text AS number
  `
  if (!order) throw createError({ statusCode: 503, statusMessage: 'Order draft insert failed' })
  for (const line of snapshots) {
    const [hold] = await tx`
      UPDATE commerce_product_variants
      SET stock_reserved=stock_reserved+${line.quantity},updated_at=now()
      WHERE id=${line.id}::uuid
        AND stock_reserved+${line.quantity}<=stock_on_hand
      RETURNING id
    `
    if (!hold) throw createError({ statusCode: 409, statusMessage: 'Stock changed during reservation' })
    await tx`
      INSERT INTO commerce_order_items
        (order_id,variant_id,sku_snapshot,title_snapshot,quantity,unit_price_toman,line_total_toman)
      VALUES (${String(order.id)}::uuid,${line.id}::uuid,${line.sku},
        ${line.title},${line.quantity},${line.unit}::bigint,${line.total}::bigint)
    `
    await tx`
      INSERT INTO commerce_operational_order_holds (order_id,variant_id,quantity,created_at,expires_at)
      VALUES (${String(order.id)}::uuid,${line.id}::uuid,${line.quantity},
        ${holdCreatedAt}::timestamptz,${holdCreatedAt}::timestamptz+interval '15 minutes')
    `
  }
  await tx`
    INSERT INTO commerce_operational_order_requests
      (customer_id,request_key,expected_subtotal_toman,order_id)
    VALUES (${customerId}::uuid,${key},${expected}::bigint,${String(order.id)}::uuid)
  `
  await tx`
    INSERT INTO commerce_operational_order_events (order_id,event_type,held_units)
    VALUES (${String(order.id)}::uuid,'reserved',${snapshots.reduce((sum,line)=>sum+line.quantity,0)})
  `
  await tx`DELETE FROM commerce_cart_items WHERE cart_id=${String(cart.id)}::uuid`
  return {
    id: String(order.id),order_number:String(order.number),status:'pending_payment',
    subtotal_toman:expected, expires_in_minutes:15,replayed:false,
    payment_enabled:false as const,
  }
}

export async function cancelOperationalDraft(tx: Tx, customerId: string, orderId: string) {
  const [customer] = await tx`
    SELECT id FROM commerce_customers WHERE id=${customerId}::uuid FOR UPDATE
  `
  if (!customer) throw createError({ statusCode: 401, statusMessage: 'Customer unavailable' })
  const [order] = await tx`
    SELECT o.id::text AS id,o.status
    FROM commerce_orders o
    JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.id=${orderId}::uuid AND o.customer_id=${customerId}::uuid
    FOR UPDATE OF o
  `
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Order not found' })
  if (order.status==='cancelled') return { id:orderId,status:'cancelled',replayed:true,payment_enabled:false as const }
  if (order.status!=='pending_payment')
    throw createError({ statusCode: 409, statusMessage: 'Order is not pending' })
  await releaseOperationalHolds(tx, orderId, 'customer_cancelled')
  return { id:orderId,status:'cancelled',replayed:false,payment_enabled:false as const }
}

async function releaseOperationalHolds(tx: Tx, orderId: string, reason: 'customer_cancelled' | 'hold_expired') {
  // The caller holds the order row lock. Payment is forbidden by migration
  // 011; any unexpected payment record requires manual reconciliation.
  const [payment] = await tx`
    SELECT EXISTS (SELECT 1 FROM commerce_payments WHERE order_id=${orderId}::uuid) AS present
  `
  if (!payment || payment.present)
    throw createError({ statusCode: 409, statusMessage: 'Order requires payment reconciliation' })
  const holds = await tx`
    SELECT h.variant_id::text AS variant_id,h.quantity
    FROM commerce_operational_order_holds h
    JOIN commerce_product_variants v ON v.id=h.variant_id
    WHERE h.order_id=${orderId}::uuid AND h.state='held'
    ORDER BY v.id FOR UPDATE OF v,h
  `
  if (!holds.length)
    throw createError({ statusCode: 409, statusMessage: 'Pending order has no active reservation' })
  const items = await tx`
    SELECT variant_id::text AS variant_id,quantity
    FROM commerce_order_items WHERE order_id=${orderId}::uuid
    ORDER BY variant_id FOR SHARE
  `
  const quantities = new Map(items.map(item => [String(item.variant_id), Number(item.quantity)] as const))
  if (items.length !== holds.length ||
      holds.some(hold => quantities.get(String(hold.variant_id)) !== Number(hold.quantity)))
    throw createError({ statusCode: 409, statusMessage: 'Order and reservation quantities do not match' })
  for (const hold of holds) {
    const [released] = await tx`
      UPDATE commerce_product_variants
      SET stock_reserved=stock_reserved-${Number(hold.quantity)},updated_at=now()
      WHERE id=${String(hold.variant_id)}::uuid
        AND stock_reserved>=${Number(hold.quantity)}
      RETURNING id
    `
    if (!released) throw createError({ statusCode: 409, statusMessage: 'Reservation mismatch: no partial release' })
  }
  const released = await tx`
    UPDATE commerce_operational_order_holds
    SET state='released',settled_at=clock_timestamp()
    WHERE order_id=${orderId}::uuid AND state='held'
    RETURNING variant_id
  `
  if (released.length !== holds.length)
    throw createError({ statusCode: 409, statusMessage: 'Reservation release conflict' })
  const [closed] = await tx`
    UPDATE commerce_orders SET status='cancelled',updated_at=clock_timestamp()
    WHERE id=${orderId}::uuid AND status='pending_payment'
    RETURNING id
  `
  if (!closed) throw createError({ statusCode: 409, statusMessage: 'Order changed during release' })
  await tx`
    INSERT INTO commerce_operational_order_events (order_id,event_type,held_units)
    VALUES (${orderId}::uuid,${reason},${holds.reduce((sum,hold)=>sum+Number(hold.quantity),0)})
  `
}

/**
 * Idempotent internal maintenance entry point. A trusted scheduler can run it
 * via the separately authenticated internal endpoint. Not a public route.
 */
export async function sweepExpiredOperationalDrafts(sql: Sql, limit = 50) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw createError({ statusCode: 400, statusMessage: 'Invalid sweep batch size' })
  const candidates = await sql`
    SELECT h.order_id::text AS id, MIN(h.expires_at) AS deadline
    FROM commerce_operational_order_holds h
    JOIN commerce_orders o ON o.id=h.order_id
    JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.status='pending_payment' AND h.state='held' AND h.expires_at<=clock_timestamp()
    GROUP BY h.order_id ORDER BY deadline,id LIMIT ${limit}
  `
  let cancelled = 0
  let reconciliationRequired = 0
  for (const candidate of candidates) {
    try {
      const completed = await sql.begin(async tx => {
      const [order] = await tx`
        SELECT o.id FROM commerce_orders o
        JOIN commerce_operational_order_requests r ON r.order_id=o.id
        WHERE o.id=${String(candidate.id)}::uuid AND o.status='pending_payment'
        FOR UPDATE OF o
      `
      if (!order) return false
      const [expired] = await tx`
        SELECT COUNT(*)::integer AS count
        FROM commerce_operational_order_holds
        WHERE order_id=${String(candidate.id)}::uuid AND state='held'
          AND expires_at<=clock_timestamp()
      `
      if (!Number(expired?.count)) return false
      await releaseOperationalHolds(tx, String(candidate.id), 'hold_expired')
      return true
      })
      if (completed) cancelled += 1
    } catch (error) {
      // A single inconsistent order must not roll back other orders' releases.
      // Unexpected infrastructure errors still fail the batch visibly.
      if (!error || typeof error !== 'object' || !('statusCode' in error) || error.statusCode !== 409) throw error
      reconciliationRequired++
    }
  }
  return { expired_orders:cancelled,examined:candidates.length,
    reconciliation_required:reconciliationRequired,
    remaining_possible:candidates.length===limit || reconciliationRequired>0 }
}
