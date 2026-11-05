import { defineEventHandler, getQuery, setHeader } from 'h3'
import { requireAdmin } from '../../../../../utils/admin-guard'
import { dbError, pageArgs } from '../../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../../utils/commerce-db'

/** Read-only SKU inventory review; prices and stock always come from PostgreSQL. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const query = getQuery(event)
  const { page, limit, offset } = pageArgs(query)
  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : ''
  const needsReview = query.needs_review === 'true'
  try {
    const sql = useCommerceDb()
    const data = await sql`
      SELECT v.id::text AS id, v.updated_at::text AS revision, v.sku,
        v.title AS variant_title, v.price_toman::text AS price_toman,
        v.sale_price_toman::text AS sale_price_toman,
        v.stock_on_hand, v.stock_reserved, v.is_active,
        p.id::text AS product_id, p.title_fa AS product_title, p.slug AS product_slug,
        p.image_url, p.status AS product_status,
        c.name_fa AS category_name, c.is_active AS category_active,
        (p.status = 'active' AND c.is_active AND v.is_active
          AND NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NOT NULL
          AND COALESCE(v.sale_price_toman, v.price_toman) > 0
          AND v.stock_on_hand > v.stock_reserved) AS catalog_candidate
      FROM commerce_product_variants v
      JOIN commerce_products p ON p.id = v.product_id
      JOIN commerce_categories c ON c.id = p.category_id
      WHERE (${search} = '' OR v.sku ILIKE '%' || ${search} || '%'
        OR v.title ILIKE '%' || ${search} || '%'
        OR p.title_fa ILIKE '%' || ${search} || '%'
        OR p.slug ILIKE '%' || ${search} || '%')
        AND (${needsReview}::boolean = false OR NOT (
          p.status = 'active' AND c.is_active AND v.is_active
          AND NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NOT NULL
          AND COALESCE(v.sale_price_toman, v.price_toman) > 0
          AND v.stock_on_hand > v.stock_reserved
        ))
      ORDER BY v.updated_at DESC, v.id DESC
      LIMIT ${limit} OFFSET ${offset}
    `
    const [counts] = await sql`
      SELECT COUNT(*)::integer AS total
      FROM commerce_product_variants v
      JOIN commerce_products p ON p.id = v.product_id
      JOIN commerce_categories c ON c.id = p.category_id
      WHERE (${search} = '' OR v.sku ILIKE '%' || ${search} || '%'
        OR v.title ILIKE '%' || ${search} || '%'
        OR p.title_fa ILIKE '%' || ${search} || '%'
        OR p.slug ILIKE '%' || ${search} || '%')
        AND (${needsReview}::boolean = false OR NOT (
          p.status = 'active' AND c.is_active AND v.is_active
          AND NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NOT NULL
          AND COALESCE(v.sale_price_toman, v.price_toman) > 0
          AND v.stock_on_hand > v.stock_reserved
        ))
    `
    const total = Number(counts?.total || 0)
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
  } catch (error) {
    dbError(error)
  }
})
