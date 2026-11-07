import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { sweepExpiredLiveHolds } from '../../../../utils/live-order-expiry'

/** Explicit administrator maintenance only. No public reservation writer exists. */
export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  if (process.env.DROPZONE_LIVE_ORDER_SWEEP_ENABLED !== 'true')
    throw createError({ statusCode: 503, statusMessage: 'Live reservation maintenance is disabled' })
  requireAdminOrigin(event)
  const admin = await requireAdmin(event)
  const body: unknown = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    (body as Record<string, unknown>).confirm !== 'expire_unpaid_live_reservations') {
    throw createError({ statusCode: 400, statusMessage: 'Explicit expiry maintenance confirmation required' })
  }
  const data = await sweepExpiredLiveHolds(useCommerceDb(), admin.id)
  return { data, checkout_enabled: false as const, payment_verified: false as const }
})
