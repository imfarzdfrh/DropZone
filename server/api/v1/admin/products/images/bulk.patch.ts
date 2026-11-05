import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../../utils/admin-guard'
import { dbError, invalid, objectBody, uuid } from '../../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { trustedCuratedPhoto } from '../../../../../utils/curated-media'
import { readProductImage } from '../../../../../utils/product-media'

const UPLOADED_IMAGE = /^\/api\/v1\/product-media\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:jpg|png|webp))$/

/**
 * Explicit, atomic cover assignments only for products whose entire gallery is empty.
 * Sources are either exact-slug curated, credited Commons media or locally uploaded
 * images that the server can actually read. No arbitrary CDN URLs are accepted.
 */
export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const body = objectBody(await readBody(event))
  if (body.confirm !== true || !Array.isArray(body.items) ||
      body.items.length < 1 || body.items.length > 40) {
    return invalid('Confirm 1 to 40 product images')
  }
  const seen = new Set<string>()
  const items = body.items.map((value: unknown) => {
    const data = objectBody(value)
    if (Object.keys(data).some(k => !['product_id', 'url'].includes(k))) {
      return invalid('Unexpected image field')
    }
    const productId = uuid(data.product_id, 'product_id')
    if (seen.has(productId)) return invalid('Duplicate product in image batch')
    seen.add(productId)
    if (typeof data.url !== 'string' || data.url.length > 1000) return invalid('Invalid image URL')
    const uploaded = UPLOADED_IMAGE.exec(data.url)
    return { productId, url: data.url, uploaded: uploaded?.[1] ?? null }
  })
  items.sort((a, b) => a.productId.localeCompare(b.productId))

  try {
    // Validate uploaded files before opening any DB transaction.
    for (const item of items) {
      if (item.uploaded) await readProductImage(item.uploaded)
    }
    const sql = useCommerceDb()
    const updated = await sql.begin(async tx => {
      let count = 0
      for (const item of items) {
        const [product] = await tx`
          SELECT id::text AS id, slug, image_url, image_urls
          FROM commerce_products
          WHERE id = ${item.productId}::uuid
          FOR UPDATE
        `
        if (!product) throw createError({ statusCode: 404, statusMessage: 'Product no longer exists' })
        if (typeof product.image_url === 'string' && product.image_url.trim() ||
            !Array.isArray(product.image_urls) || product.image_urls.length !== 0) {
          throw createError({ statusCode: 409, statusMessage: 'Product already has media; reload before saving' })
        }
        if (!item.uploaded && !trustedCuratedPhoto(String(product.slug), item.url)) {
          throw createError({ statusCode: 400, statusMessage: 'Image is not licensed and matched to this model' })
        }
        await tx`
          UPDATE commerce_products
          SET image_url = ${item.url},
            image_urls = jsonb_build_array(${item.url}::text),
            updated_at = now()
          WHERE id = ${item.productId}::uuid
        `
        count++
      }
      return count
    })
    return { data: { updated } }
  } catch (error) {
    dbError(error)
  }
})
