import { defineEventHandler, setHeader } from 'h3'
import { requireAdminOrigin, revokeAdminSession } from '../../../../utils/admin-guard'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await revokeAdminSession(event)
  setHeader(event, 'Cache-Control', 'no-store')
  return { ok: true }
})
