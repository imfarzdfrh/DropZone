import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../utils/customer-auth'
import {
  requireOrderSandbox, sandboxKey, sandboxShippingAddress, sandboxSubtotal, startSandboxOrder,
} from '../../../utils/sandbox-order'

// Test-only API: requires explicit opt-in + disposable database + loopback peer.
// Do not connect the normal checkout button to this endpoint.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const body: unknown = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({ statusCode: 400, statusMessage: 'Expected JSON object' })
  const input = body as Record<string, unknown>
  const key = sandboxKey(input.idempotency_key)
  const expected = sandboxSubtotal(input.expected_subtotal_toman)
  const shippingAddress = sandboxShippingAddress(input.shipping_address)
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const result = await sql.begin(tx =>
    startSandboxOrder(tx, customer.id, key, expected, shippingAddress),
  )
  return {
    data: result,
    currency: 'IRT' as const,
    amountUnit: 'toman' as const,
  }
})
