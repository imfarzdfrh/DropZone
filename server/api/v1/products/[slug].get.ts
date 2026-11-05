import { defineEventHandler, getRouterParam, createError } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid product slug' })
  }

  let product
  let variants
  try {
    const sql = useCommerceDb()
    const products = await sql`
      SELECT
        p.id::text AS id,
        p.slug,
        p.title_fa,
        p.title_en,
        p.description_fa,
        p.image_url, p.image_urls,
        p.kind,
        p.specifications,
        EXISTS (SELECT 1 FROM commerce_product_variants seed
          WHERE seed.product_id = p.id AND seed.sku LIKE 'DZ-CAT-%') AS curated_seed,
        c.slug AS category_slug,
        c.name_fa AS category_name_fa,
        b.slug AS brand_slug,
        b.name AS brand_name
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
      LEFT JOIN commerce_brands b ON b.id = p.brand_id
      WHERE p.slug = ${slug} AND p.status = 'active'
      LIMIT 1
    `
    product = products[0]
    if (!product) {
      throw createError({ statusCode: 404, statusMessage: 'Product not found' })
    }

    variants = await sql`
      SELECT
        id::text AS id,
        sku,
        (sku LIKE 'DZ-CAT-%') AS curated_seed,
        title,
        options,
        price_toman::text AS price_toman,
        sale_price_toman::text AS sale_price_toman,
        GREATEST(stock_on_hand - stock_reserved, 0) AS available_units
      FROM commerce_product_variants
      WHERE product_id = ${product.id}::uuid AND is_active = true
      ORDER BY created_at, id
    `
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error && error.statusCode === 404) {
      throw error
    }
    console.error('[commerce] product detail failed', error)
    throw createError({ statusCode: 503, statusMessage: 'Catalog temporarily unavailable' })
  }

  return { data: { ...product, variants }, currency: 'IRT', amountUnit: 'toman' }
})
