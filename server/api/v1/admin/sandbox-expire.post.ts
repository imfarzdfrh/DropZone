import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../utils/admin-guard'
import { useCommerceDb } from '../../../utils/commerce-db'
import { expireSandboxOrderHolds } from '../../../utils/sandbox-order-expiration'
import { requireOrderSandbox } from '../../../utils/sandbox-order'

/**
 * Admin session cookie is scoped to /api/v1/admin, so this route resides there.\n * Manual sandbox maintenance only. Rejected on any regular dev/live DB,
 * remote request, unauthenticated caller or mismatched Origin.
 */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  await requireAdmin(event)
  const body: unknown = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({ statusCode: 400, statusMessage: 'Expected JSON object' })
  }
  const input = body as Record<string, unknown>
  if (Object.keys(input).some(key => key !== 'limit') ||
      !Number.isInteger(input.limit) || (input.limit as number) < 1 ||
      (input.limit as number) > 50) {
    throw createError({ statusCode: 400, statusMessage: 'Use a batch limit between 1 and 50' })
  }
  const sql = useCommerceDb()
  const data = await sql.begin(tx => expireSandboxOrderHolds(tx, input.limit as number))
  return { data }
})
