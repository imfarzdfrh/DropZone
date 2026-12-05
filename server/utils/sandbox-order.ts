import { createError, getRequestHeaders, getRequestIP, getRequestURL, type H3Event } from 'h3'
import type postgres from 'postgres'
import { hasProxyIndicators } from './api-response-policy'

type Tx = postgres.TransactionSql
const KEY = /^[A-Za-z0-9_-]{16,72}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MONEY = /^(0|[1-9][0-9]{0,17})$/

export interface SandboxShippingAddress {
  [key: string]: string | null
  recipient_name: string
  phone: string
  province: string
  city: string
  address: string
  postal_code: string | null
  delivery_note: string | null
}

// This module is intentionally NOT wired to normal /checkout, /api/v1/cart
// or production order creation. A second opt-in, a disposable DB name and
// an actual loopback peer are all required for every request.
export function requireOrderSandbox(event: H3Event) {
  const db = process.env.DATABASE_URL
  let dbName = ''
  try { dbName = db ? new URL(db).pathname : '' } catch { /* fail closed */ }
  const peer = getRequestIP(event, { xForwardedFor: false })
  const loopback = peer === '127.0.0.1' || peer === '::1' || peer === '::ffff:127.0.0.1'
  const hostname = getRequestURL(event).hostname
  if (process.env.DROPZONE_SANDBOX_ORDERS_ENABLED !== 'true' ||
      !['/dropzone_ci', '/dropzone_sandbox'].includes(dbName) ||
      hasProxyIndicators(getRequestHeaders(event)) ||
      !loopback || !['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
    throw createError({ statusCode: 404, statusMessage: 'Route unavailable' })
  }
}

export function sandboxKey(value: unknown): string {
  if (typeof value !== 'string' || !KEY.test(value))
    throw createError({ statusCode: 400, statusMessage: 'Invalid idempotency key' })
  return value
}
export function sandboxSubtotal(value: unknown): string {
  if (typeof value !== 'string' || !MONEY.test(value))
    throw createError({ statusCode: 400, statusMessage: 'Expected subtotal must be a nonnegative integer string in toman' })
  return value
}
export function sandboxOrderId(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value))
    throw createError({ statusCode: 400, statusMessage: 'Invalid order ID' })
  return value
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
function normalizeDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, digit => {
    const faIndex = FA_DIGITS.indexOf(digit)
    return String(faIndex >= 0 ? faIndex : AR_DIGITS.indexOf(digit))
  })
}
function requiredText(value: unknown, field: string, min: number, max: number) {
  if (typeof value !== 'string') throw createError({ statusCode: 400, statusMessage: 'Invalid delivery address' })
  const result = value.trim()
  if (result.length < min || result.length > max)
    throw createError({ statusCode: 400, statusMessage: 'Invalid delivery address: ' + field })
  return result
}
function optionalText(value: unknown, max: number) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || value.trim().length > max)
    throw createError({ statusCode: 400, statusMessage: 'Invalid optional delivery field' })
  return value.trim() || null
}
export function sandboxShippingAddress(value: unknown): SandboxShippingAddress | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'object' || Array.isArray(value))
    throw createError({ statusCode: 400, statusMessage: 'Invalid delivery address' })
  const input = value as Record<string, unknown>
  const recipient_name = requiredText(input.recipient_name, 'recipient name', 2, 100)
  const rawPhone = requiredText(input.phone, 'phone', 8, 24)
  const phone = normalizeDigits(rawPhone).replace(/[()\s-]/g, '')
  if (!/^\+?[0-9]{8,16}$/.test(phone))
    throw createError({ statusCode: 400, statusMessage: 'Invalid delivery phone number' })
  const province = requiredText(input.province, 'province', 2, 80)
  const city = requiredText(input.city, 'city', 2, 80)
  const address = requiredText(input.address, 'street address', 8, 500)
  const rawPostal = optionalText(input.postal_code, 20)
  const postal_code = rawPostal ? normalizeDigits(rawPostal).replace(/[\s-]/g, '') : null
  if (postal_code && !/^[0-9]{5,12}$/.test(postal_code))
    throw createError({ statusCode: 400, statusMessage: 'Invalid postal code' })
  const delivery_note = optionalText(input.delivery_note, 500)
  return { recipient_name, phone, province, city, address, postal_code, delivery_note }
}

export async function startSandboxOrder(
  tx: Tx, customerId: string, key: string, expected: string,
  shippingAddress: SandboxShippingAddress | null,
) {
  // One lock per customer serializes competing submissions and idempotency replays.
  const [customer] = await tx`SELECT id FROM commerce_customers
    WHERE id = ${customerId}::uuid FOR UPDATE`
  if (!customer) throw createError({ statusCode: 401, statusMessage: 'Customer no longer available' })

  const [prior] = await tx`
    SELECT r.order_id::text AS id, r.expected_subtotal_toman::text AS expected,
      o.order_number::text AS order_number, o.status,
      (o.shipping_address IS NOT DISTINCT FROM ${shippingAddress ? tx.json(shippingAddress) : null}::jsonb) AS same_shipping
    FROM commerce_sandbox_order_requests r
    JOIN commerce_orders o ON o.id = r.order_id
    WHERE r.customer_id = ${customerId}::uuid AND r.request_key = ${key}
  `
  const [cart] = await tx`
    SELECT id::text AS id FROM commerce_cart_sessions
    WHERE customer_id = ${customerId}::uuid FOR UPDATE
  `
  if (prior) {
    if (String(prior.expected) !== expected)
      throw createError({ statusCode: 409, statusMessage: 'Idempotency key reused with a different amount' })
    if (!prior.same_shipping)
      throw createError({ statusCode: 409, statusMessage: 'Idempotency key reused with a different delivery address' })
    if (cart) {
      const [remaining] = await tx`
        SELECT COUNT(*)::integer AS count FROM commerce_cart_items
        WHERE cart_id = ${String(cart.id)}::uuid
      `
      if (Number(remaining?.count) > 0)
        throw createError({ statusCode: 409, statusMessage: 'Use a new idempotency key for a new cart' })
    }
    return { id: String(prior.id), order_number: String(prior.order_number),
      status: String(prior.status), subtotal_toman: String(prior.expected),
      shipping_quote_pending: shippingAddress !== null,
      replayed: true, sandbox: true, paymentVerified: false }
  }
  if (!cart) throw createError({ statusCode: 409, statusMessage: 'Cart is empty' })

  // Deterministic variant row locking across shoppers avoids over-reservation.
  // JOIN conditions restrict checkout to published and enabled products.
  const lines = await tx`
    SELECT v.id::text AS variant_id, v.sku, v.title,
      p.title_fa AS product_title, p.kind, ci.quantity,
      v.price_toman::text AS regular_price_toman,
      v.sale_price_toman::text AS sale_price_toman,
      (v.stock_on_hand - v.stock_reserved)::integer AS available_units
    FROM commerce_cart_items ci
    JOIN commerce_product_variants v ON v.id = ci.variant_id
    JOIN commerce_products p ON p.id = v.product_id
    JOIN commerce_categories c ON c.id = p.category_id
    WHERE ci.cart_id = ${String(cart.id)}::uuid
      AND v.is_active = true AND p.status = 'active' AND c.is_active = true
    ORDER BY v.id
    FOR UPDATE OF v
  `
  const [all] = await tx`
    SELECT COUNT(*)::integer AS count FROM commerce_cart_items
    WHERE cart_id = ${String(cart.id)}::uuid
  `
  if (!lines.length || lines.length !== Number(all?.count))
    throw createError({ statusCode: 409, statusMessage: 'Cart contains unavailable products' })

  const requiresDelivery = lines.some(row => row.kind === 'physical')
  if (requiresDelivery && !shippingAddress)
    throw createError({ statusCode: 400, statusMessage: 'A delivery address is required for physical products' })
  if (!requiresDelivery && shippingAddress)
    throw createError({ statusCode: 400, statusMessage: 'Digital-only orders do not accept a delivery address' })

  let subtotal = BigInt(0)
  const snapshots = lines.map(row => {
    const regular = BigInt(String(row.regular_price_toman))
    const sale = row.sale_price_toman === null ? null : BigInt(String(row.sale_price_toman))
    const unit = sale !== null && sale < regular ? sale : regular
    const quantity = Number(row.quantity)
    if (quantity <= 0 || quantity > 20 || quantity > Number(row.available_units))
      throw createError({ statusCode: 409, statusMessage: 'Cart quantity exceeds available stock' })
    subtotal += unit * BigInt(quantity)
    return { variantId: String(row.variant_id), sku: String(row.sku),
      title: String(row.product_title) + ' · ' + String(row.title),
      unit: unit.toString(), quantity,
      lineTotal: (unit * BigInt(quantity)).toString() }
  })
  if (subtotal <= BigInt(0) || subtotal.toString() !== expected)
    throw createError({ statusCode: 409, statusMessage: 'Cart price changed; review it again' })

  const [order] = await tx`
    INSERT INTO commerce_orders
      (customer_id, status, subtotal_toman, shipping_toman, discount_toman, total_toman, shipping_address)
    VALUES (${customerId}::uuid, 'pending_payment', ${subtotal.toString()}, 0, 0, ${subtotal.toString()},
      ${shippingAddress ? tx.json(shippingAddress) : null}::jsonb)
    RETURNING id::text AS id, order_number::text AS order_number
  `
  if (!order) throw createError({ statusCode: 503, statusMessage: 'Could not create sandbox order' })
  for (const line of snapshots) {
    const [reserved] = await tx`
      UPDATE commerce_product_variants
      SET stock_reserved = stock_reserved + ${line.quantity}, updated_at = now()
      WHERE id = ${line.variantId}::uuid
        AND stock_reserved + ${line.quantity} <= stock_on_hand
      RETURNING id
    `
    if (!reserved) throw createError({ statusCode: 409, statusMessage: 'Stock changed during reservation' })
    await tx`
      INSERT INTO commerce_order_items
        (order_id, variant_id, sku_snapshot, title_snapshot, quantity, unit_price_toman, line_total_toman)
      VALUES (${String(order.id)}::uuid, ${line.variantId}::uuid,
        ${line.sku}, ${line.title}, ${line.quantity}, ${line.unit}, ${line.lineTotal})
    `
    await tx`
      INSERT INTO commerce_sandbox_order_holds (order_id, variant_id, quantity)
      VALUES (${String(order.id)}::uuid, ${line.variantId}::uuid, ${line.quantity})
    `
  }
  await tx`
    INSERT INTO commerce_sandbox_order_requests (customer_id, request_key, expected_subtotal_toman, order_id)
    VALUES (${customerId}::uuid, ${key}, ${subtotal.toString()}, ${String(order.id)}::uuid)
  `
  await tx`DELETE FROM commerce_cart_items WHERE cart_id = ${String(cart.id)}::uuid`
  return { id: String(order.id), order_number: String(order.order_number),
    status: 'pending_payment', subtotal_toman: subtotal.toString(),
    shipping_quote_pending: requiresDelivery,
    replayed: false, sandbox: true, paymentVerified: false }
}

export async function settleSandboxOrder(
  tx: Tx, customerId: string, id: string, outcome: 'simulate_success' | 'cancel',
) {
  const [customer] = await tx`SELECT id FROM commerce_customers
    WHERE id = ${customerId}::uuid FOR UPDATE`
  if (!customer) throw createError({ statusCode: 401, statusMessage: 'Customer no longer available' })
  const [order] = await tx`
    SELECT o.id::text AS id, o.status, o.total_toman::text AS total_toman,
      (o.shipping_address IS NOT NULL) AS shipping_quote_pending
    FROM commerce_orders o
    JOIN commerce_sandbox_order_requests r ON r.order_id = o.id
    WHERE o.id = ${id}::uuid AND o.customer_id = ${customerId}::uuid
    FOR UPDATE OF o
  `
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Sandbox order not found' })
  if (outcome === 'simulate_success' && order.shipping_quote_pending) {
    const [quote] = await tx`
      SELECT id FROM commerce_sandbox_shipping_quotes
      WHERE order_id = ${id}::uuid AND status='accepted' AND expires_at>now()
      LIMIT 1
    `
    if (!quote) throw createError({ statusCode: 409, statusMessage: 'Shipping quote must be finalized before simulated payment (accepted and unexpired)' })
  }
  const goal = outcome === 'cancel' ? 'cancelled' : 'paid'
  if (order.status !== 'pending_payment') {
    if (order.status !== goal) throw createError({ statusCode: 409, statusMessage: 'Order already finalized' })
    return { id, status: goal, replayed: true, sandbox: true,
      simulatedPayment: goal === 'paid', paymentVerified: false }
  }
  // Lock all related variants deterministically while holding the order lock.
  const lines = await tx`
    SELECT h.variant_id::text AS variant_id, h.quantity, h.state,
      h.expires_at > now() AS hold_valid
    FROM commerce_sandbox_order_holds h
    JOIN commerce_product_variants v ON v.id = h.variant_id
    WHERE h.order_id = ${id}::uuid ORDER BY v.id
    FOR UPDATE OF v, h
  `
  if (!lines.length || lines.some(line => line.state !== 'held'))
    throw createError({ statusCode: 409, statusMessage: 'Invalid order reservation state' })
  if (outcome === 'simulate_success' && lines.some(line => !line.hold_valid))
    throw createError({ statusCode: 409, statusMessage: 'Stock reservation has expired; cancel and release stock' })
  for (const line of lines) {
    if (outcome === 'cancel') {
      const [released] = await tx`
        UPDATE commerce_product_variants
        SET stock_reserved = stock_reserved - ${Number(line.quantity)}, updated_at = now()
        WHERE id = ${String(line.variant_id)}::uuid AND stock_reserved >= ${Number(line.quantity)}
        RETURNING id
      `
      if (!released) throw createError({ statusCode: 409, statusMessage: 'Reservation mismatch' })
    } else {
      const [captured] = await tx`
        UPDATE commerce_product_variants
        SET stock_reserved = stock_reserved - ${Number(line.quantity)},
            stock_on_hand = stock_on_hand - ${Number(line.quantity)}, updated_at = now()
        WHERE id = ${String(line.variant_id)}::uuid
          AND stock_reserved >= ${Number(line.quantity)}
          AND stock_on_hand >= ${Number(line.quantity)}
        RETURNING id
      `
      if (!captured) throw createError({ statusCode: 409, statusMessage: 'Reservation mismatch' })
    }
  }
  await tx`
    UPDATE commerce_sandbox_order_holds
    SET state = ${outcome === 'cancel' ? 'released' : 'captured'}, settled_at = now()
    WHERE order_id = ${id}::uuid AND state = 'held'
  `
  if (outcome === 'simulate_success') {
    // SIMULATED ONLY. This code never contacts a gateway or verifies a bank receipt.
    await tx`
      INSERT INTO commerce_payments
        (order_id, provider, provider_transaction_id, amount_toman, status, verified_at)
      VALUES (${id}::uuid, 'sandbox_simulated', ${id}, ${String(order.total_toman)}, 'verified', now())
    `
  }
  await tx`
    UPDATE commerce_orders SET status = ${goal}, updated_at = now() WHERE id = ${id}::uuid
  `
  return { id, status: goal, replayed: false, sandbox: true,
    simulatedPayment: goal === 'paid', paymentVerified: false }
}
