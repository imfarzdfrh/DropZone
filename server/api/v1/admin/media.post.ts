import { createError, defineEventHandler, getHeader, readMultipartFormData } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../utils/admin-guard'
import { saveProductImage } from '../../../utils/product-media'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await requireAdmin(event)
  const contentLength = Number(getHeader(event, 'content-length') || 0)
  if (contentLength > 3 * 1024 * 1024 + 10240) {
    throw createError({ statusCode: 413, statusMessage: 'Image is too large (3 MB maximum)' })
  }
  // Production MUST also impose an ingress request body limit.
  const parts = await readMultipartFormData(event)
  if (!parts || parts.length !== 1 || parts[0]?.name !== 'file' || !parts[0]?.data) {
    throw createError({ statusCode: 400, statusMessage: 'Exactly one image file is required' })
  }
  const url = await saveProductImage(parts[0].data)
  return { data: { url } }
})
