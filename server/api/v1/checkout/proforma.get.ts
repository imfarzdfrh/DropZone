import { createError, defineEventHandler, setHeader } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer } from '../../../utils/customer-auth'
import { catalogApprovalSnapshot, latestCatalogApproval } from '../../../utils/catalog-approval'
import { findCustomerShipping } from '../../../utils/checkout-shipping'

/**
 * Server-authoritative, customer-owned advisory pro forma.
 * This is NOT an invoice or an order: no writes, stock holds, tax promises,
 * verified carrier charges, payment intent, bank redirect or checkout unlock.
 * The real order transaction must independently revalidate every condition.
 */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireAuthEnabled()
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)

  try {
    return await sql.begin(async (tx) => {
      await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
      const [cart] = await tx`
        SELECT id::text AS id FROM commerce_cart_sessions
        WHERE customer_id=${customer.id}::uuid LIMIT 1
      `
      const rows = cart ? await tx`
        SELECT ci.variant_id::text AS variant_id, ci.quantity,
          v.sku, v.title AS variant_title, v.is_active AS variant_active,
          v.price_toman::text AS regular_price_toman,
          v.sale_price_toman::text AS sale_price_toman,
          v.stock_on_hand, v.stock_reserved,
          p.id::text AS product_id, p.title_fa AS title_fa,
          p.title_en, p.slug, p.kind, p.status AS product_status,
          c.is_active AS category_active
        FROM commerce_cart_items ci
        JOIN commerce_product_variants v ON v.id=ci.variant_id
        JOIN commerce_products p ON p.id=v.product_id
        JOIN commerce_categories c ON c.id=p.category_id
        WHERE ci.cart_id=${String(cart.id)}::uuid ORDER BY v.id
      ` : []

      const approvals = new Map<string, boolean>()
      for (const item of rows) {
        const id = String(item.product_id)
        if (approvals.has(id)) continue
        const snapshot = await catalogApprovalSnapshot(tx, id)
        const approval = await latestCatalogApproval(tx, id, snapshot.fingerprint)
        approvals.set(id, snapshot.ready_for_review && approval.status === 'approved')
      }

      let subtotal = 0n
      let physical = false
      const lines = rows.map((row) => {
        const quantity = Number(row.quantity)
        const regular = BigInt(String(row.regular_price_toman))
        const sale = row.sale_price_toman === null
          ? null : BigInt(String(row.sale_price_toman))
        const unit = sale !== null && sale < regular ? sale : regular
        const available = Math.max(0, Number(row.stock_on_hand) - Number(row.stock_reserved))
        const reasons: string[] = []
        if (!row.variant_active || !row.category_active || row.product_status !== 'active')
          reasons.push('inactive_product')
        if (!approvals.get(String(row.product_id))) reasons.push('seller_approval_missing_or_stale')
        if (quantity < 1 || quantity > 20 || quantity > available)
          reasons.push('stock_unavailable')
        if (unit <= 0n) reasons.push('unpriced_product')
        if (row.kind === 'physical') physical = true
        const total = unit * BigInt(quantity)
        subtotal += total
        return {
          variant_id: String(row.variant_id),
          sku: String(row.sku), slug: String(row.slug),
          title_fa: String(row.title_fa), title_en: row.title_en ? String(row.title_en) : null,
          variant_title: String(row.variant_title),
          kind: String(row.kind),
          quantity, available_units: available,
          unit_price_toman: unit.toString(),
          line_total_toman: total.toString(),
          reasons,
        }
      })

      const blockers: string[] = []
      if (!customer.email_verified) blockers.push('email_not_verified')
      if (!rows.length) blockers.push('cart_empty')
      if (rows.length > 30) blockers.push('cart_too_large')
      if (lines.some(line => line.reasons.length)) blockers.push('cart_items_need_review')
      if (subtotal > 900000000000000000n) blockers.push('subtotal_exceeds_limit')

      let shipping: {
        request_id: string; quote_id: string; carrier_name: string; service_name: string;
        province: string; city: string; fee_toman: string; expires_at: string
      } | null = null
      const shippingEnabled = process.env.DROPZONE_SHIPPING_QUOTES_ENABLED === 'true'
      if (physical) {
        if (!shippingEnabled) blockers.push('shipping_service_disabled')
        else if (!blockers.length) {
          const request = await findCustomerShipping(tx, customer.id)
          const quote = request?.quote
          if (request?.valid && request.subtotal_toman === subtotal.toString() &&
            request.quote_accepted && quote &&
            quote.status === 'accepted' && !quote.expired) {
            shipping = {
              request_id: String(request.id), quote_id: String(quote.id),
              carrier_name: String(quote.carrier_name), service_name: String(quote.service_name),
              province: String(request.province), city: String(request.city),
              fee_toman: String(quote.fee_toman), expires_at: String(quote.expires_at),
            }
          } else blockers.push('shipping_quote_missing_stale_or_expired')
        } else blockers.push('shipping_quote_needs_recheck')
      }

      const reviewReady = blockers.length === 0
      const indicativeTotal = reviewReady
        ? (subtotal + BigInt(shipping?.fee_toman || '0')).toString() : null

      return {
        data: {
          lines,
          subtotal_toman: subtotal.toString(),
          requires_delivery: physical,
          customer_email_verified: Boolean(customer.email_verified),
          shipping,
          indicative_total_toman: indicativeTotal,
          review_ready: reviewReady,
          blockers,
          taxes_calculated: false,
          delivery_date_confirmed: false,
          order_creation_enabled: false,
          stock_reserved: false,
          payment_enabled: false,
          payment_verified: false,
        },
        advisory_only: true as const,
        currency: 'IRT' as const,
        amountUnit: 'toman' as const,
      }
    })
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) throw error
    console.error('[checkout] advisory proforma unavailable', error)
    throw createError({
      statusCode: 503,
      statusMessage: 'Order estimate is temporarily unavailable. No order was created.',
    })
  }
})
