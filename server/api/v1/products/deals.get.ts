import { createError, defineEventHandler, getQuery } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'

function positiveInteger(value: unknown, fallback: number, cap: number): number {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,5}$/.test(value)) return fallback
  return Math.min(Number(value), cap)
}

/**
 * A deal is a REAL, active and in-stock variant with a strictly lower sale price.
 * Select both prices from the same variant to avoid false markdowns when a
 * product has variants with different prices. No demo or draft entries.
 * Highest percentage discount is shown once per product.
 */
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const page = positiveInteger(query.page, 1, 100000)
  const limit = positiveInteger(query.limit, 12, 48)
  const offset = (page - 1) * limit

  try {
    const sql = useCommerceDb()
    const data = await sql`
      SELECT
        p.id::text AS id,
        p.slug, p.title_fa, p.title_en, p.description_fa,
        p.image_url, p.kind,
        c.slug AS category_slug, c.name_fa AS category_name_fa,
        b.slug AS brand_slug, b.name AS brand_name,
        d.id::text AS variant_id,
        d.sku AS variant_sku,
        (d.sku LIKE 'DZ-CAT-%') AS curated_seed,
        d.price_toman::text AS regular_price_toman,
        d.sale_price_toman::text AS sale_price_toman,
        d.sale_price_toman::text AS starting_price_toman,
        (d.price_toman - d.sale_price_toman)::text AS saved_amount_toman,
        GREATEST(1, ROUND(
          100 * (d.price_toman - d.sale_price_toman)::numeric / d.price_toman
        ))::integer AS discount_percent,
        (d.stock_on_hand - d.stock_reserved)::integer AS available_units
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
      LEFT JOIN commerce_brands b ON b.id = p.brand_id
      JOIN LATERAL (
        SELECT v.id, v.sku, v.price_toman, v.sale_price_toman,
               v.stock_on_hand, v.stock_reserved
        FROM commerce_product_variants v
        WHERE v.product_id = p.id
          AND v.is_active = true
          AND v.price_toman > 0
          AND v.sale_price_toman IS NOT NULL
          AND v.sale_price_toman >= 0
          AND v.sale_price_toman < v.price_toman
          AND v.stock_on_hand > v.stock_reserved
        ORDER BY
          (v.price_toman - v.sale_price_toman)::numeric / v.price_toman DESC,
          v.price_toman - v.sale_price_toman DESC,
          v.id
        LIMIT 1
      ) d ON true
      WHERE p.status = 'active'
      ORDER BY
        (d.price_toman - d.sale_price_toman)::numeric / d.price_toman DESC,
        d.price_toman - d.sale_price_toman DESC,
        p.created_at DESC,
        p.id DESC
      LIMIT ${limit} OFFSET ${offset}
    `
    const [totalRow] = await sql`
      SELECT COUNT(*)::integer AS total
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
      WHERE p.status = 'active'
        AND EXISTS (
          SELECT 1 FROM commerce_product_variants v
          WHERE v.product_id = p.id AND v.is_active = true
            AND v.price_toman > 0
            AND v.sale_price_toman IS NOT NULL
            AND v.sale_price_toman >= 0
            AND v.sale_price_toman < v.price_toman
            AND v.stock_on_hand > v.stock_reserved
        )
    `
    const total = Number(totalRow?.total ?? 0)
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      currency: 'IRT',
      amountUnit: 'toman',
    }
  } catch (error) {
    console.error('[commerce] hot deals query failed', error)
    throw createError({ statusCode: 503, statusMessage: 'Deals temporarily unavailable' })
  }
})
