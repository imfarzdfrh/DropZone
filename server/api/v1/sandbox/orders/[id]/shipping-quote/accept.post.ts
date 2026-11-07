import { createError, defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { useCommerceDb } from '../../../../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../../../../utils/customer-auth'
import { requireOrderSandbox, sandboxOrderId } from '../../../../../../utils/sandbox-order'
import { acceptSandboxShippingQuote, shippingFee, shippingQuoteId } from '../../../../../../utils/sandbox-shipping'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const orderId = sandboxOrderId(getRouterParam(event, 'id'))
  const payload: unknown = await readBody(event)
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    throw createError({ statusCode: 400, statusMessage: 'Expected shipping confirmation' })
  const input = payload as Record<string, unknown>
  if (Object.keys(input).some(key => !['quote_id','expected_fee_toman'].includes(key)))
    throw createError({ statusCode: 400, statusMessage: 'Unexpected shipping confirmation field' })
  const quoteId = shippingQuoteId(input.quote_id)
  const expected = shippingFee(input.expected_fee_toman)
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const data = await sql.begin(tx => acceptSandboxShippingQuote(
    tx, orderId, customer.id, quoteId, expected,
  ))
  return { data, currency: 'IRT' as const, amountUnit: 'toman' as const }
})
