import { createError, defineEventHandler, getRouterParam, setHeader } from 'h3'
import { requireAdmin } from '../../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../../utils/commerce-db'
import { currentShippingCart, requireLatestShippingRequest, requireShippingQuotesEnabled, shippingUuid } from '../../../../../../utils/checkout-shipping'

import { carrierRateCapabilities } from '../../../../../../utils/carrier-rate'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireShippingQuotesEnabled()
  await requireAdmin(event)
  const id = shippingUuid(getRouterParam(event, 'id'))
  return useCommerceDb().begin(async tx => {
    // All reads use one snapshot. The quote write independently revalidates
    // the same fingerprint, so an outdated preview cannot authorize a quote.
    await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY`
    const [request] = await tx`
      SELECT customer_id::text AS customer_id, cart_id::text AS cart_id,
        cart_fingerprint, subtotal_toman::text AS subtotal_toman,
        created_at > clock_timestamp() - interval '24 hours' AS fresh
      FROM commerce_checkout_shipping_requests WHERE id = ${id}::uuid
    `
    if (!request) throw createError({ statusCode: 404, statusMessage: 'Shipping request not found' })
    if (!request.fresh) throw createError({ statusCode: 409, statusMessage: 'Shipping request expired' })
    await requireLatestShippingRequest(tx, String(request.customer_id), id)
    const current = await currentShippingCart(tx, String(request.customer_id))
    if (current.cart_id !== request.cart_id || current.fingerprint !== request.cart_fingerprint ||
        current.subtotal_toman !== request.subtotal_toman)
      throw createError({ statusCode: 409, statusMessage: 'Shipping request is stale; a new request is required' })
    return {
      data: { request_id: id, package_summary: current.package_summary, rate_capabilities: carrierRateCapabilities },
      advisory_only: true as const,
      payment_enabled: false as const,
    }
  })
})
