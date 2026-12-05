import { createError } from 'h3'
import type postgres from 'postgres'
import { currentShippingCart, requireLatestShippingRequest } from './checkout-shipping'
import type { SandboxShippingAddress } from './sandbox-order'

export interface OperationalShippingIntent {
  request_id: string
  quote_id: string
  expected_fee_toman: string
  address: SandboxShippingAddress
}

/** Caller already holds customer, cart, product and variant locks.
 * Verified package writes lock the variant as well. This is an advisory
 * quote for a sandbox draft, not proof of actual carrier service.
 */
export async function verifyOperationalShipping(tx: postgres.TransactionSql, customerId: string,
  cartId: string, subtotal: string, intent: OperationalShippingIntent) {
  if (process.env.DROPZONE_SHIPPING_QUOTES_ENABLED !== 'true' ||
      process.env.DROPZONE_SHIPPING_PACKAGE_PROFILES_ENABLED !== 'true')
    throw createError({ statusCode: 409, statusMessage: 'Verified shipping and package controls are required' })
  await requireLatestShippingRequest(tx, customerId, intent.request_id)
  const current = await currentShippingCart(tx, customerId)
  const [request] = await tx`
    SELECT id::text AS id,cart_id::text AS cart_id,cart_fingerprint,
      subtotal_toman::text AS subtotal,province,city
    FROM commerce_checkout_shipping_requests
    WHERE id=${intent.request_id}::uuid AND customer_id=${customerId}::uuid
      AND created_at>clock_timestamp()-interval '24 hours'
    FOR UPDATE
  `
  if (!request || request.cart_id !== cartId || current.cart_id !== cartId ||
      request.cart_fingerprint !== current.fingerprint || request.subtotal !== subtotal ||
      current.subtotal_toman !== subtotal || !current.package_summary ||
      request.province !== intent.address.province || request.city !== intent.address.city)
    throw createError({ statusCode: 409, statusMessage: 'Shipping destination or cart changed' })
  const [quote] = await tx`
    SELECT id::text AS id,carrier_name,service_name,source_reference,
      fee_toman::text AS fee_toman,expires_at::text AS expires_at
    FROM commerce_checkout_shipping_quotes
    WHERE id=${intent.quote_id}::uuid AND request_id=${intent.request_id}::uuid
      AND status='accepted' AND source_confirmed AND accepted_at IS NOT NULL
      AND accepted_at<expires_at AND accepted_at<=clock_timestamp()
      AND expires_at>clock_timestamp()
    FOR UPDATE
  `
  if (!quote || quote.fee_toman !== intent.expected_fee_toman)
    throw createError({ statusCode: 409, statusMessage: 'Accepted shipping quote changed or expired' })
  const [used] = await tx`
    SELECT order_id FROM commerce_operational_order_shipping
    WHERE request_id=${intent.request_id}::uuid OR quote_id=${intent.quote_id}::uuid
  `
  if (used) throw createError({ statusCode: 409, statusMessage: 'Shipping request already used for an order' })
  return {
    request_id: intent.request_id, quote_id: intent.quote_id,
    cart_fingerprint: current.fingerprint, province: String(request.province), city: String(request.city),
    carrier_name: String(quote.carrier_name), service_name: String(quote.service_name),
    source_reference: String(quote.source_reference), fee_toman: String(quote.fee_toman),
    expires_at: String(quote.expires_at),
  }
}
