import { defineEventHandler, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { expireSandboxHolds } from '../../../../../utils/sandbox-shipping'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  await requireAdmin(event)
  const data = await expireSandboxHolds(useCommerceDb())
  return { data }
})
