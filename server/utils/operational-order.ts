import { createError } from 'h3'
import type postgres from 'postgres'
import { catalogApprovalSnapshot, latestCatalogApproval } from './catalog-approval'
import { verifyOperationalShipping, type OperationalShippingIntent } from './operational-shipping'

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
 * Physical drafts require a verified, accepted advisory quote and exact destination.
 * This does not establish a carrier booking or enable real payment.
 *
 * Locks customer + cart + product rows + every variant of each selected product
 * so approval fingerprints, quantities and prices cannot race with edits.
 * All writes are atomic, idempotent and maintain stock_reserved invariants.
 */
export async function createOperationalDraft(
  tx: Tx, customerId: string, key: string, expected: string,
  shipping: OperationalShippingIntent | null = null,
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
      o.shipping_toman::text AS shipping_toman,o.total_toman::text AS total_toman,
      os.request_id::text AS request_id,os.quote_id::text AS quote_id,
      o.shipping_address IS NOT DISTINCT FROM ${shipping ? tx.json(shipping.address) : null}::jsonb AS address_matches,
      (SELECT MIN(h.expires_at)::text FROM commerce_operational_order_holds h
        WHERE h.order_id=o.id) AS expires_at
    FROM commerce_operational_order_requests r
    JOIN commerce_orders o ON o.id=r.order_id
    LEFT JOIN commerce_operational_order_shipping os ON os.order_id=o.id
    WHERE r.customer_id=${customerId}::uuid AND r.request_key=${key}
  `
  const [cart] = await tx`
    SELECT id::text AS id FROM commerce_cart_sessions
    WHERE customer_id=${customerId}::uuid FOR UPDATE
  `
  if (previous) {
    if (String(previous.subtotal) !== expected || !previous.address_matches ||
        previous.request_id !== (shipping?.request_id ?? null) ||
        previous.quote_id !== (shipping?.quote_id ?? null) ||
        previous.shipping_toman !== (shipping?.expected_fee_toman ?? '0'))
      throw createError({ statusCode: 409, statusMessage: 'Order request key reused with changed amount or shipping intent' })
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
      shipping_toman: String(previous.shipping_toman), total_toman: String(previous.total_toman),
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
    SELECT c.id FROM commerce_categories c
    WHERE c.id IN (
      SELECT p.category_id FROM commerce_products p
      JOIN commerce_product_variants v ON v.product_id=p.id
      JOIN commerce_cart_items ci ON ci.variant_id=v.id
      WHERE ci.cart_id=${String(cart.id)}::uuid
    )
    ORDER BY c.id FOR SHARE OF c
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
  const hasPhysical = lines.some(row => row.kind === 'physical')
  if (hasPhysical !== Boolean(shipping))
    throw createError({ statusCode: 409, statusMessage: 'Physical shipping intent required only for physical carts' })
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
      id: String(row.variant_id), sku: String(row.sku), fulfillmentKind: String(row.kind),
      title: String(row.product_title) + ' · ' + String(row.variant_title),
      quantity: qty, unit: unit.toString(), total: total.toString(),
    }
  })
  if (subtotal > 900000000000000000n || subtotal.toString() !== expected)
    throw createError({ statusCode: 409, statusMessage: 'Cart prices changed; review again' })

  const acceptedShipping = shipping ? await verifyOperationalShipping(tx, customerId, String(cart.id), expected, shipping) : null
  const shippingFee = acceptedShipping?.fee_toman ?? '0'
  const total = (subtotal + BigInt(shippingFee)).toString()
  // Use a single database clock value; a physical hold cannot outlive its quote.
  const [deadline] = await tx`
    WITH clock AS (SELECT clock_timestamp() AS started)
    SELECT started::text AS created_at,
      LEAST(started+interval '15 minutes',COALESCE(${acceptedShipping?.expires_at ?? null}::timestamptz,started+interval '15 minutes'))::text AS expires_at,
      COALESCE(${acceptedShipping?.expires_at ?? null}::timestamptz>started,true) AS valid
    FROM clock
  `
  if (!deadline) throw createError({ statusCode: 503, statusMessage: 'Reservation clock unavailable' })
  if (!deadline.valid) throw createError({ statusCode: 409, statusMessage: 'Shipping quote expired before reservation' })
  const holdCreatedAt = String(deadline.created_at)
  const holdExpiresAt = String(deadline.expires_at)
  const [order] = await tx`
    INSERT INTO commerce_orders
      (customer_id,status,subtotal_toman,shipping_toman,discount_toman,total_toman,shipping_address)
    VALUES (${customerId}::uuid,'pending_payment',${expected}::bigint,${shippingFee}::bigint,0,${total}::bigint,
      ${shipping ? tx.json(shipping.address) : null}::jsonb)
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
        (order_id,variant_id,sku_snapshot,title_snapshot,quantity,unit_price_toman,line_total_toman,fulfillment_kind)
      VALUES (${String(order.id)}::uuid,${line.id}::uuid,${line.sku},
        ${line.title},${line.quantity},${line.unit}::bigint,${line.total}::bigint,${line.fulfillmentKind})
    `
    await tx`
      INSERT INTO commerce_operational_order_holds (order_id,variant_id,quantity,created_at,expires_at)
      VALUES (${String(order.id)}::uuid,${line.id}::uuid,${line.quantity},
        ${holdCreatedAt}::timestamptz,${holdExpiresAt}::timestamptz)
    `
  }
  await tx`
    INSERT INTO commerce_operational_order_requests
      (customer_id,request_key,expected_subtotal_toman,order_id)
    VALUES (${customerId}::uuid,${key},${expected}::bigint,${String(order.id)}::uuid)
  `
  if (acceptedShipping) {
    await tx`
      INSERT INTO commerce_operational_order_shipping
        (order_id,request_id,quote_id,cart_fingerprint,province,city,carrier_name,service_name,source_reference,fee_toman,quote_expires_at)
      VALUES (${String(order.id)}::uuid,${acceptedShipping.request_id}::uuid,${acceptedShipping.quote_id}::uuid,
        ${acceptedShipping.cart_fingerprint},${acceptedShipping.province},${acceptedShipping.city},
        ${acceptedShipping.carrier_name},${acceptedShipping.service_name},${acceptedShipping.source_reference},
        ${shippingFee}::bigint,${acceptedShipping.expires_at}::timestamptz)
    `
  }
  await tx`
    INSERT INTO commerce_operational_order_events (order_id,event_type,held_units)
    VALUES (${String(order.id)}::uuid,'reserved',${snapshots.reduce((sum,line)=>sum+line.quantity,0)})
  `
  await tx`DELETE FROM commerce_cart_items WHERE cart_id=${String(cart.id)}::uuid`
  return {
    id: String(order.id),order_number:String(order.number),status:'pending_payment',
    subtotal_toman:expected, shipping_toman:shippingFee,total_toman:total,
    expires_at:holdExpiresAt,replayed:false,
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
