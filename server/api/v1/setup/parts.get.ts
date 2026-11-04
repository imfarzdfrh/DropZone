import { createError, defineEventHandler } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'
import { fromLiveCatalog, type LiveSetupRow } from '../../../utils/setup-catalog'

/** Active PostgreSQL variants and integer Toman prices; never demo inventory. */
export default defineEventHandler(async () => {
  try {
    const sql = useCommerceDb()
    const rows = await sql`
      SELECT
        v.id::text AS variant_id, v.sku,
        p.slug AS product_slug, p.title_fa, p.title_en,
        b.slug AS brand_slug, p.image_url, p.specifications,
        COALESCE(v.sale_price_toman, v.price_toman)::text AS price_toman,
        GREATEST(v.stock_on_hand - v.stock_reserved, 0)::integer AS available_units
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
      LEFT JOIN commerce_brands b ON b.id = p.brand_id
      JOIN commerce_product_variants v ON v.product_id = p.id AND v.is_active = true
      WHERE p.status = 'active' AND p.kind = 'physical'
        AND p.specifications ? 'setupSlot'
        AND p.specifications ? 'setupExactModel'
      ORDER BY p.created_at DESC, v.created_at, v.id
      LIMIT 500
    `
    const data = rows
      .map(row => fromLiveCatalog(row as unknown as LiveSetupRow))
      .filter((part): part is NonNullable<typeof part> => part !== null)
    return { data, source: 'postgresql', amountUnit: 'toman' as const, currency: 'IRT' as const }
  } catch (error) {
    console.error('[setup] live product feed failed', error)
    throw createError({ statusCode: 503, statusMessage: 'Live setup inventory temporarily unavailable' })
  }
})
