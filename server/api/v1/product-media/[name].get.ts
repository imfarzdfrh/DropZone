import { defineEventHandler, getRouterParam, setHeader } from 'h3'
import { mediaFileName, readProductImage } from '../../../utils/product-media'

export default defineEventHandler(async (event) => {
  const name = mediaFileName(String(getRouterParam(event, 'name') || ''))
  const bytes = await readProductImage(name)
  setHeader(event, 'Content-Type', name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg')
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  setHeader(event, 'Content-Security-Policy', "default-src 'none'; sandbox")
  setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
  return bytes
})
