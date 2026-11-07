import { createError, defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../../utils/commerce-db'
import { requireOrderSandbox, sandboxOrderId } from '../../../../../../utils/sandbox-order'
import { issueSandboxShippingQuote, shippingFee, shippingText } from '../../../../../../utils/sandbox-shipping'

// No real carrier lookup: an administrator records a human-verified test quote.
export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  const admin = await requireAdmin(event)
  const orderId = sandboxOrderId(getRouterParam(event, 'id'))
  const body: unknown = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({ statusCode: 400, statusMessage: 'Expected quote fields' })
  const input = body as Record<string, unknown>
  if (Object.keys(input).some(key => !['carrier_name','source_reference','fee_toman'].includes(key)))
    throw createError({ statusCode: 400, statusMessage: 'Unexpected shipping quote field' })
  const carrier = shippingText(input.carrier_name, 'carrier_name', 2, 100)
  const reference = shippingText(input.source_reference, 'source_reference', 3, 180)
  const fee = shippingFee(input.fee_toman)
  const sql = useCommerceDb()
  const data = await sql.begin(tx =>
    issueSandboxShippingQuote(tx, orderId, admin.id, fee, carrier, reference))
  return { data, currency: 'IRT' as const, amountUnit: 'toman' as const }
})
