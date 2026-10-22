import { defineEventHandler, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  return { data: await requireAdmin(event) }
})
