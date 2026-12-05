import { createHash } from 'node:crypto'
import { createError } from 'h3'
import type postgres from 'postgres'
import { catalogApprovalSnapshot, latestCatalogApproval } from './catalog-approval'
import { summarizeShipment, type ShipmentPackageLine } from './shipment-summary'

type Sql = postgres.Sql | postgres.TransactionSql
type Tx = postgres.TransactionSql
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const KEY = /^[A-Za-z0-9_-]{16,72}$/
const FEE = /^(0|[1-9][0-9]{0,7})$/

export function requireShippingQuotesEnabled() {
  if (process.env.DROPZONE_SHIPPING_QUOTES_ENABLED !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Shipping quote requests are not enabled' })
  }
}
export function shippingUuid(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value))
    throw createError({ statusCode: 400, statusMessage: 'Invalid shipping request ID' })
  return value
}
export function shippingKey(value: unknown): string {
  if (typeof value !== 'string' || !KEY.test(value))
    throw createError({ statusCode: 400, statusMessage: 'Invalid idempotency key' })
  return value
}
export function shippingField(value: unknown, name: string, min: number, max: number): string {
  if (typeof value !== 'string' || value.trim().length < min ||
    value.trim().length > max || [...value].some(char => char.charCodeAt(0) < 32))
    throw createError({ statusCode: 400, statusMessage: 'Invalid '+name })
  return value.trim()
}
export function shippingPrice(value: unknown): string {
  if (typeof value !== 'string' || !FEE.test(value) || BigInt(value) > 20000000n)
    throw createError({ statusCode: 400, statusMessage: 'Invalid shipping fee in toman' })
  return value
}

export interface ShippingCartState {
  cart_id: string
  fingerprint: string
  subtotal_toman: string
  physical_items: number
  items: number
  package_summary: ReturnType<typeof summarizeShipment> | null
}

/** An advisory cart identity, NOT a final payable quote or inventory hold.
 * Unrelated customers' stock_reserved changes do not invalidate it.
 * Merchant-approved product state, SKU price, qty and stock-on-hand do.
 */
export async function currentShippingCart(sql: Sql, customerId: string): Promise<ShippingCartState> {
  const [cart] = await sql`
    SELECT id::text AS id FROM commerce_cart_sessions
    WHERE customer_id=${customerId}::uuid LIMIT 1
  `
  if (!cart) throw createError({ statusCode: 409, statusMessage: 'Cart is empty' })
  const lines = await sql`
    SELECT ci.variant_id::text AS variant_id, ci.quantity, v.sku,
      p.id::text AS product_id, p.kind, p.status AS product_status,
      c.is_active AS category_active, v.is_active AS variant_active,
      v.price_toman::text AS regular_toman,
      v.sale_price_toman::text AS sale_toman,
      v.stock_on_hand,v.stock_reserved
    FROM commerce_cart_items ci
    JOIN commerce_product_variants v ON v.id=ci.variant_id
    JOIN commerce_products p ON p.id=v.product_id
    JOIN commerce_categories c ON c.id=p.category_id
    WHERE ci.cart_id=${String(cart.id)}::uuid ORDER BY v.id
  `
  if (!lines.length || lines.length > 30)
    throw createError({ statusCode: 409, statusMessage: 'Cart must contain 1–30 items' })

  let physical = 0
  let subtotal = 0n
  const revision: unknown[] = []
  const packageLines: ShipmentPackageLine[] = []
  const reviewed = new Map<string, string>()
  const requirePackages = process.env.DROPZONE_SHIPPING_PACKAGE_PROFILES_ENABLED === 'true'
  // Load all package profiles in one query, and never query the optional
  // migration when its feature gate is off.
  const packageRows = requirePackages && lines.some(row => row.kind === 'physical')
    ? await sql`
        SELECT p.variant_id::text AS variant_id,p.revision,p.weight_grams,
          p.length_mm,p.width_mm,p.height_mm,p.fragile
        FROM commerce_variant_shipping_profiles p
        JOIN commerce_cart_items ci ON ci.variant_id=p.variant_id
        WHERE ci.cart_id=${String(cart.id)}::uuid
      `
    : []
  const packages = new Map(packageRows.map(row => [String(row.variant_id), row] as const))
  for (const row of lines) {
    const productId = String(row.product_id)
    if (row.kind === 'physical' && requirePackages) {
      const pack = packages.get(String(row.variant_id))
      if (!pack) throw createError({
        statusCode: 409, statusMessage: 'Verified package dimensions are missing for a physical SKU',
      })
      packageLines.push({
        variant_id: String(row.variant_id), sku: String(row.sku), quantity: Number(row.quantity),
        weight_grams: Number(pack.weight_grams), length_mm: Number(pack.length_mm),
        width_mm: Number(pack.width_mm), height_mm: Number(pack.height_mm),
        fragile: Boolean(pack.fragile), revision: Number(pack.revision),
      })
      // Dimensions and weight are included to expire a quote after any update.
      revision.push(['package', String(row.variant_id), Number(pack.weight_grams),
        Number(pack.length_mm), Number(pack.width_mm), Number(pack.height_mm),
        Boolean(pack.fragile), Number(pack.revision)])
    }
    const qty = Number(row.quantity)
    const available = Number(row.stock_on_hand) - Number(row.stock_reserved)
    const normal = BigInt(String(row.regular_toman))
    const sale = row.sale_toman === null ? null : BigInt(String(row.sale_toman))
    const unit = sale !== null && sale < normal ? sale : normal
    if (!row.category_active || row.product_status !== 'active' || !row.variant_active ||
      qty < 1 || qty > available || unit <= 0n)
      throw createError({ statusCode: 409, statusMessage: 'Cart contains an unavailable or unpriced product' })
    if (row.kind === 'physical') physical++
    if (!reviewed.has(productId)) {
      const product = await catalogApprovalSnapshot(sql,productId)
      const approval = await latestCatalogApproval(sql,productId,product.fingerprint)
      if (!product.ready_for_review || approval.status !== 'approved')
        throw createError({ statusCode: 409, statusMessage: 'At least one product has no current seller approval' })
      reviewed.set(productId,product.fingerprint)
    }
    subtotal += unit*BigInt(qty)
    revision.push([String(row.variant_id),qty,unit.toString(),reviewed.get(productId)])
  }
  if (physical === 0)
    throw createError({ statusCode: 409, statusMessage: 'No physical products require shipping' })
  if (subtotal > 900000000000000000n)
    throw createError({ statusCode: 409, statusMessage: 'Cart subtotal is too large' })
  return {
    cart_id:String(cart.id),fingerprint:createHash('sha256').update(JSON.stringify(revision)).digest('hex'),
    subtotal_toman:subtotal.toString(),physical_items:physical,items:lines.length,
    package_summary: requirePackages ? summarizeShipment(packageLines) : null,
  }
}

export async function currentShippingOffer(sql: Sql, requestId: string) {
  const [quote] = await sql`
    SELECT id::text AS id,version,carrier_name,service_name,source_reference,
      fee_toman::text AS fee_toman,status,expires_at::text AS expires_at,
      created_at::text AS created_at,accepted_at::text AS accepted_at,
      expires_at<=clock_timestamp() AS expired
    FROM commerce_checkout_shipping_quotes
    WHERE request_id=${requestId}::uuid AND status IN ('offered','accepted')
    ORDER BY version DESC LIMIT 1
  `
  return quote || null
}

export async function requestManualShipping(
  tx: Tx,customerId:string,key:string,province:string,city:string,
) {
  // Reuse customer mutex across checkout actions so duplicate quote requests
  // from simultaneous tabs cannot bypass rate limits or idempotency.
  await tx`SELECT id FROM commerce_customers WHERE id=${customerId}::uuid FOR UPDATE`
  await tx`SELECT id FROM commerce_cart_sessions WHERE customer_id=${customerId}::uuid FOR SHARE`
  const current=await currentShippingCart(tx,customerId)
  const [prior]=await tx`
    SELECT id::text AS id, cart_fingerprint,province,city,cart_id::text AS cart_id
    FROM commerce_checkout_shipping_requests
    WHERE customer_id=${customerId}::uuid AND request_key=${key}
  `
  if (prior) {
    if (prior.cart_fingerprint!==current.fingerprint || prior.province!==province ||
      prior.city!==city || String(prior.cart_id)!==current.cart_id)
      throw createError({ statusCode: 409, statusMessage:'Request key reused with changed cart or destination' })
    return { id:String(prior.id),replayed:true,payment_enabled:false as const }
  }
  const [count]=await tx`
    SELECT COUNT(*)::integer AS total
    FROM commerce_checkout_shipping_requests
    WHERE customer_id=${customerId}::uuid AND created_at>now()-interval '24 hours'
  `
  if (Number(count?.total)>=10)
    throw createError({ statusCode: 429, statusMessage:'Daily shipping request limit reached' })
  const [created]=await tx`
    INSERT INTO commerce_checkout_shipping_requests
      (customer_id,cart_id,request_key,cart_fingerprint,subtotal_toman,province,city)
    VALUES (${customerId}::uuid,${current.cart_id}::uuid,${key},
      ${current.fingerprint},${current.subtotal_toman}::bigint,${province},${city})
    RETURNING id::text AS id
  `
  return {id:String(created!.id),replayed:false,payment_enabled:false as const}
}

/** Only the newest request is actionable; older destinations remain history. */
export async function requireLatestShippingRequest(sql: Sql, customerId: string, requestId: string) {
  const [latest] = await sql`
    SELECT id::text AS id, created_at > clock_timestamp()-interval '24 hours' AS fresh
    FROM commerce_checkout_shipping_requests
    WHERE customer_id=${customerId}::uuid ORDER BY created_at DESC,id DESC LIMIT 1
  `
  if (!latest || latest.id !== requestId || !latest.fresh)
    throw createError({ statusCode:409,statusMessage:'Shipping request was replaced or expired; request a new quote' })
}

export async function findCustomerShipping(tx: Sql,customerId:string) {
  const [request]=await tx`
    SELECT id::text AS id,cart_id::text AS cart_id,cart_fingerprint,
      subtotal_toman::text AS subtotal_toman,province,city,
      created_at::text AS created_at,
      created_at > clock_timestamp()-interval '24 hours' AS fresh
    FROM commerce_checkout_shipping_requests
    WHERE customer_id=${customerId}::uuid ORDER BY created_at DESC,id DESC LIMIT 1
  `
  if (!request) return null
  let valid=false
  let reason='cart_changed_or_unapproved'
  try {
    const current=await currentShippingCart(tx,customerId)
    valid=Boolean(request.fresh) && current.cart_id===String(request.cart_id) &&
      current.fingerprint===request.cart_fingerprint &&
      current.subtotal_toman===String(request.subtotal_toman)
    if (valid) reason=''
  } catch { /* stale/unsafe carts are never quoted as valid */ }
  const quote=await currentShippingOffer(tx,String(request.id))
  return {
    id:String(request.id),province:request.province,city:request.city,
    subtotal_toman:String(request.subtotal_toman),
    valid,invalid_reason:reason,quote,
    quote_accepted:valid && quote?.status==='accepted' && !quote.expired,
    payment_enabled:false as const,
    order_creation_enabled:false as const,
  }
}

export async function issueManualShippingQuote(
  tx:Tx,requestId:string,adminId:string,carrier:string,service:string,
  reference:string,fee:string,
) {
  // Same customer -> cart -> request lock order as customer acceptance.
  const [preview]=await tx`
    SELECT customer_id::text AS customer_id
    FROM commerce_checkout_shipping_requests WHERE id=${requestId}::uuid
  `
  if (!preview) throw createError({ statusCode:404,statusMessage:'Shipping request not found' })
  await tx`SELECT id FROM commerce_customers WHERE id=${String(preview.customer_id)}::uuid FOR UPDATE`
  await tx`SELECT id FROM commerce_cart_sessions WHERE customer_id=${String(preview.customer_id)}::uuid FOR SHARE`
  await requireLatestShippingRequest(tx,String(preview.customer_id),requestId)
  const current=await currentShippingCart(tx,String(preview.customer_id))
  const [request]=await tx`
    SELECT cart_id::text AS cart_id,cart_fingerprint,subtotal_toman::text AS subtotal,
      created_at>clock_timestamp()-interval '24 hours' AS fresh
    FROM commerce_checkout_shipping_requests WHERE id=${requestId}::uuid FOR UPDATE
  `
  if (!request || !request.fresh || request.cart_id!==current.cart_id ||
    request.cart_fingerprint!==current.fingerprint || request.subtotal!==current.subtotal_toman)
    throw createError({ statusCode:409,statusMessage:'Shipping request expired or cart changed' })
  const existing=await currentShippingOffer(tx,requestId)
  if (existing?.status==='accepted')
    throw createError({ statusCode:409,statusMessage:'An accepted quote cannot be overwritten' })
  const [version]=await tx`
    SELECT COALESCE(MAX(version),0)::integer AS latest
    FROM commerce_checkout_shipping_quotes WHERE request_id=${requestId}::uuid
  `
  if(Number(version?.latest)>=100)
    throw createError({ statusCode:409,statusMessage:'Quote revision limit reached' })
  if(existing) await tx`
    UPDATE commerce_checkout_shipping_quotes SET status='superseded'
    WHERE id=${String(existing.id)}::uuid AND status='offered'
  `
  const [quote]=await tx`
    INSERT INTO commerce_checkout_shipping_quotes
      (request_id,version,carrier_name,service_name,source_reference,
       source_confirmed,fee_toman,quoted_by_admin,expires_at)
    VALUES (${requestId}::uuid,${Number(version?.latest||0)+1},
      ${carrier},${service},${reference},true,${fee}::bigint,
      ${adminId}::uuid,now()+interval '15 minutes')
    RETURNING id::text AS id
  `
  return {id:String(quote!.id),version:Number(version?.latest||0)+1,fee_toman:fee,
    payment_enabled:false as const}
}

export async function acceptManualShippingQuote(
  tx:Tx,customerId:string,requestId:string,quoteId:string,expectedFee:string,
) {
  await tx`SELECT id FROM commerce_customers WHERE id=${customerId}::uuid FOR UPDATE`
  const [owned]=await tx`
    SELECT id FROM commerce_checkout_shipping_requests
    WHERE id=${requestId}::uuid AND customer_id=${customerId}::uuid
  `
  if(!owned) throw createError({ statusCode:404,statusMessage:'Shipping request not found' })
  await requireLatestShippingRequest(tx,customerId,requestId)
  await tx`SELECT id FROM commerce_cart_sessions WHERE customer_id=${customerId}::uuid FOR SHARE`
  const current=await currentShippingCart(tx,customerId)
  const [request]=await tx`
    SELECT cart_id::text AS cart_id,cart_fingerprint,
      subtotal_toman::text AS subtotal
    FROM commerce_checkout_shipping_requests
    WHERE id=${requestId}::uuid AND customer_id=${customerId}::uuid FOR UPDATE
  `
  if(!request) throw createError({ statusCode:404,statusMessage:'Shipping request not found' })
  if(request.cart_id!==current.cart_id || request.cart_fingerprint!==current.fingerprint ||
    request.subtotal!==current.subtotal_toman)
    throw createError({ statusCode:409,statusMessage:'Cart changed; request a new shipping quote' })
  const [quote]=await tx`
    SELECT id::text AS id,fee_toman::text AS fee,status,expires_at>clock_timestamp() AS valid
    FROM commerce_checkout_shipping_quotes
    WHERE id=${quoteId}::uuid AND request_id=${requestId}::uuid FOR UPDATE
  `
  if(!quote || quote.status!=='offered' || !quote.valid || quote.fee!==expectedFee)
    throw createError({ statusCode:409,statusMessage:'Shipping fee was replaced or expired' })
  const [accepted] = await tx`
    UPDATE commerce_checkout_shipping_quotes
    SET status='accepted',accepted_at=clock_timestamp()
    WHERE id=${quoteId}::uuid AND status='offered'
      AND expires_at>clock_timestamp()
    RETURNING id
  `
  if (!accepted) throw createError({ statusCode:409,statusMessage:'Shipping fee was replaced or expired' })
  const total=BigInt(current.subtotal_toman)+BigInt(expectedFee)
  return {id:requestId,quote_id:quoteId,shipping_toman:expectedFee,
    advisory_total_toman:total.toString(),accepted:true,payment_enabled:false as const}
}
