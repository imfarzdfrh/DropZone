import { createError, defineEventHandler, setHeader } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer } from '../../../utils/customer-auth'
import { catalogApprovalSnapshot, latestCatalogApproval } from '../../../utils/catalog-approval'

/**
 * Read-only pre-checkout diagnostics against real prices, available stock and
 * the seller's versioned approval events. NEVER creates an order, reserves
 * stock, accepts payment or confirms a shipping amount.
 *
 * This is an advisory snapshot, not a durable quote or a payment authority.
 * A future live-order transaction MUST recalculate and enforce these gates
 * again while locking the relevant rows.
 */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireAuthEnabled()
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)

  try {
    return await sql.begin(async tx => {
      await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
      const [cart] = await tx`
        SELECT id::text AS id
        FROM commerce_cart_sessions
        WHERE customer_id = ${customer.id}::uuid LIMIT 1
      `
      const rows = cart ? await tx`
        SELECT ci.variant_id::text AS variant_id, ci.quantity,
          v.sku, v.title AS variant_title, v.is_active AS variant_active,
          v.price_toman::text AS price_toman,
          v.sale_price_toman::text AS sale_price_toman,
          v.stock_on_hand, v.stock_reserved,
          p.id::text AS product_id, p.title_fa AS product_title,
          p.slug, p.kind, p.status AS product_status,
          c.is_active AS category_active
        FROM commerce_cart_items ci
        JOIN commerce_product_variants v ON v.id = ci.variant_id
        JOIN commerce_products p ON p.id = v.product_id
        JOIN commerce_categories c ON c.id = p.category_id
        WHERE ci.cart_id = ${String(cart.id)}::uuid
        ORDER BY v.id
      ` : []

      const productApprovals = new Map<string, {
        status: string
        checks: { image_saved: boolean; specifications_present: boolean }
      }>()
      for (const row of rows) {
        const id = String(row.product_id)
        if (productApprovals.has(id)) continue
        const snapshot = await catalogApprovalSnapshot(tx, id)
        const approval = await latestCatalogApproval(tx, id, snapshot.fingerprint)
        productApprovals.set(id, {
          status: approval.status,
          checks: {
            image_saved: snapshot.checks.image_saved,
            specifications_present: snapshot.checks.specifications_present,
          },
        })
      }

      let total = 0n
      let requiresDelivery = false
      const items = rows.map(row => {
        const approval = productApprovals.get(String(row.product_id))!
        const quantity = Number(row.quantity)
        const available = Math.max(0, Number(row.stock_on_hand) - Number(row.stock_reserved))
        const regular = BigInt(String(row.price_toman))
        const sale = row.sale_price_toman === null ? null : BigInt(String(row.sale_price_toman))
        const price = sale !== null && sale < regular ? sale : regular
        const reasons: string[] = []
        if (!row.variant_active || row.product_status !== 'active' || !row.category_active) {
          reasons.push('product_inactive')
        }
        if (quantity < 1 || quantity > available) reasons.push('stock_unavailable')
        if (price <= 0n) reasons.push('price_unavailable')
        if (!approval.checks.image_saved) reasons.push('missing_product_photo')
        if (!approval.checks.specifications_present) reasons.push('missing_specifications')
        if (approval.status !== 'approved') {
          reasons.push(approval.status === 'stale' ? 'approval_stale'
            : approval.status === 'revoked' ? 'approval_revoked' : 'approval_missing')
        }
        if (row.kind === 'physical') requiresDelivery = true
        total += price * BigInt(quantity)
        return {
          variant_id: String(row.variant_id),
          product_id: String(row.product_id),
          slug: String(row.slug),
          sku: String(row.sku),
          title: String(row.product_title),
          variant_title: String(row.variant_title),
          quantity,
          available_units: available,
          unit_price_toman: price.toString(),
          line_total_toman: (price * BigInt(quantity)).toString(),
          approval_status: approval.status,
          reasons,
          ready_for_payment_review: reasons.length === 0,
        }
      })

      const blockers: string[] = []
      if (!customer.email_verified) blockers.push('email_not_verified')
      if (items.length === 0) blockers.push('cart_empty')
      if (items.some(item => !item.ready_for_payment_review)) blockers.push('cart_items_need_review')
      if (requiresDelivery) blockers.push('shipping_quote_unavailable')
      blockers.push('payment_gateway_unavailable')

      return {
        data: {
          items,
          subtotal_toman: total.toString(),
          customer_email_verified: customer.email_verified,
          requires_delivery: requiresDelivery,
          items_verified: items.length > 0 && customer.email_verified &&
            items.every(item => item.ready_for_payment_review),
          shipping_quote_ready: false,
          payment_gateway_ready: false,
          order_creation_enabled: false,
          stock_reserved: false,
          blockers,
        },
        currency: 'IRT' as const,
        amountUnit: 'toman' as const,
        advisory_only: true as const,
      }
    })
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) throw error
    console.error('[checkout] readiness diagnostics unavailable', error)
    throw createError({
      statusCode: 503,
      statusMessage: 'Checkout readiness temporarily unavailable. No order was created.',
    })
  }
})
