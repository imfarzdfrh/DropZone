import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../utils/sandbox-order'
import { createOperationalDraft, operationalExpectedSubtotal, operationalRequestKey } from '../../../utils/operational-order'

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
  if (Object.keys(input).some(key => !['request_key','expected_subtotal_toman'].includes(key)))
    throw createError({ statusCode: 400, statusMessage: 'Unexpected draft order request field' })
  const key = operationalRequestKey(input.request_key)
  const expected = operationalExpectedSubtotal(input.expected_subtotal_toman)
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const data = await sql.begin(tx => createOperationalDraft(tx, customer.id, key, expected))
  return { data, currency: 'IRT' as const, amountUnit:'toman' as const,
    sandbox_harness: true as const, payment_verified: false as const }
})
