import { createError, defineEventHandler, getRouterParam, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { dbError, uuid } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'no-store')
  const id = uuid(getRouterParam(event, 'id'), 'id')
  try {
    const sql = useCommerceDb()
    const [product] = await sql`
      SELECT p.id::text AS id, p.slug, p.title_fa, p.title_en, p.description_fa,
        p.image_url, p.image_urls, p.kind, p.status, p.specifications,
        c.slug AS category_slug, b.slug AS brand_slug
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id
      LEFT JOIN commerce_brands b ON b.id = p.brand_id
      WHERE p.id = ${id}::uuid LIMIT 1
    `
    if (!product) throw createError({ statusCode: 404, statusMessage: 'Product not found' })
    const variants = await sql`
      SELECT id::text AS id, sku, title, options,
        price_toman::text AS price_toman, sale_price_toman::text AS sale_price_toman,
        stock_on_hand, stock_reserved, is_active
      FROM commerce_product_variants
      WHERE product_id = ${id}::uuid ORDER BY created_at, id
    `
    return { data: { ...product, variants } }
  } catch (error) {
    dbError(error)
  }
})
