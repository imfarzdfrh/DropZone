import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../utils/customer-auth'
import { requireOrderSandbox, sandboxShippingAddress } from '../../../utils/sandbox-order'
import { createOperationalDraft, operationalExpectedSubtotal, operationalRequestKey } from '../../../utils/operational-order'

import { shippingUuid, shippingPrice } from '../../../utils/checkout-shipping'
import type { OperationalShippingIntent } from '../../../utils/operational-shipping'

// Disposable database harness ONLY, not the real customer checkout path.
export default defineEventHandler(async event => {
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const body: unknown = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({ statusCode: 400, statusMessage: 'Invalid draft order request' })
  const input = body as Record<string, unknown>
  if (Object.keys(input).some(key => !['request_key','expected_subtotal_toman','shipping'].includes(key)))
    throw createError({ statusCode: 400, statusMessage: 'Unexpected draft order request field' })
  const key = operationalRequestKey(input.request_key)
  const expected = operationalExpectedSubtotal(input.expected_subtotal_toman)
  let shipping: OperationalShippingIntent | null = null
  if (input.shipping !== undefined && input.shipping !== null) {
    if (typeof input.shipping !== 'object' || Array.isArray(input.shipping))
      throw createError({statusCode:400,statusMessage:'Invalid shipping intent'})
    const intent = input.shipping as Record<string,unknown>
    if (Object.keys(intent).some(key=>!['request_id','quote_id','expected_fee_toman','address'].includes(key)))
      throw createError({statusCode:400,statusMessage:'Unexpected shipping intent field'})
    const address = sandboxShippingAddress(intent.address)
    if (!address) throw createError({statusCode:400,statusMessage:'Delivery address required'})
    shipping = { request_id:shippingUuid(intent.request_id),quote_id:shippingUuid(intent.quote_id),
      expected_fee_toman:shippingPrice(intent.expected_fee_toman),address }
  }
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const data = await sql.begin(tx => createOperationalDraft(tx, customer.id, key, expected, shipping))
  return { data, currency: 'IRT' as const, amountUnit:'toman' as const,
    sandbox_harness: true as const, payment_verified: false as const }
})
