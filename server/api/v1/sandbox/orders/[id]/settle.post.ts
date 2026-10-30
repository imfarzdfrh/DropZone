import { createError, defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { requireOrderSandbox, sandboxOrderId, settleSandboxOrder } from '../../../../../utils/sandbox-order'

// No real gateway. Success is a sandbox simulation stored ONLY in dropzone_ci/sandbox.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const id = sandboxOrderId(getRouterParam(event, 'id'))
  const body: unknown = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({ statusCode: 400, statusMessage: 'Expected JSON object' })
  const outcome = (body as Record<string, unknown>).outcome
  if (outcome !== 'simulate_success' && outcome !== 'cancel')
    throw createError({ statusCode: 400, statusMessage: 'Invalid sandbox outcome' })
  const sql = useCommerceDb()
  const customer = await requireCustomer(event, sql)
  const result = await sql.begin(tx => settleSandboxOrder(tx, customer.id, id, outcome))
  return { data: result }
})
