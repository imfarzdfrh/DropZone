import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../utils/admin-guard'
import { dbError, productPayload, uuid } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await requireAdmin(event)
  const id = uuid(getRouterParam(event, 'id'), 'id')
  const product = productPayload(await readBody(event))

  try {
    const sql = useCommerceDb()
    const [category] = await sql`
      SELECT id::text AS id FROM commerce_categories
      WHERE slug = ${product.category_slug} AND is_active = true LIMIT 1
    `
    if (!category) throw createError({ statusCode: 400, statusMessage: 'Category does not exist' })
    let brandId: string | null = null
    if (product.brand_slug) {
      const [brand] = await sql`
        SELECT id::text AS id FROM commerce_brands
        WHERE slug = ${product.brand_slug} AND is_active = true LIMIT 1
      `
      if (!brand) throw createError({ statusCode: 400, statusMessage: 'Brand does not exist' })
      brandId = String(brand.id)
    }
    const updated = await sql`
      UPDATE commerce_products SET
        category_id = ${category.id}::uuid,
        brand_id = ${brandId}::uuid,
        slug = ${product.slug}, title_fa = ${product.title_fa}, title_en = ${product.title_en},
        description_fa = ${product.description_fa}, image_url = ${product.image_url},
        image_urls = ${sql.json(product.image_urls)},
        kind = ${product.kind}, status = ${product.status},
        specifications = ${sql.json(product.specifications)},
        updated_at = now()
      WHERE id = ${id}::uuid
      RETURNING id::text AS id
    `
    if (!updated.length) throw createError({ statusCode: 404, statusMessage: 'Product not found' })
    return { data: { id } }
  } catch (error) {
    dbError(error)
  }
})
