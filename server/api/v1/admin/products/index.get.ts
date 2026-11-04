import { defineEventHandler, getQuery, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { dbError, pageArgs } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'no-store')
  const query = getQuery(event)
  const { page, limit, offset } = pageArgs(query)
  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : ''
  const status = typeof query.status === 'string' && ['active', 'draft', 'archived'].includes(query.status)
    ? query.status : null
  const category = typeof query.category === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(query.category)
    ? query.category.slice(0, 100) : null

  try {
    const sql = useCommerceDb()
    const data = await sql`
      SELECT p.id::text AS id, p.slug, p.title_fa, p.title_en, p.image_url, p.kind, p.status, p.updated_at,
        c.slug AS category_slug, c.name_fa AS category_name_fa,
        b.slug AS brand_slug, b.name AS brand_name,
        COUNT(v.id)::integer AS variant_count,
        COALESCE(BOOL_OR(
          p.status = 'active' AND c.is_active = true
          AND NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NOT NULL
          AND v.stock_on_hand > v.stock_reserved
          AND COALESCE(v.sale_price_toman, v.price_toman) > 0
        ), false) AS catalog_candidate,
        MIN(NULLIF(COALESCE(v.sale_price_toman, v.price_toman), 0))::text AS starting_price_toman,
        COALESCE(SUM(GREATEST(v.stock_on_hand - v.stock_reserved, 0)), 0)::integer AS available_units
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id
      LEFT JOIN commerce_brands b ON b.id = p.brand_id
      LEFT JOIN commerce_product_variants v ON v.product_id = p.id AND v.is_active = true
      WHERE (${status}::text IS NULL OR p.status = ${status})
        AND (${category}::text IS NULL OR c.slug = ${category})
        AND (${search} = '' OR p.title_fa ILIKE '%' || ${search} || '%'
             OR p.title_en ILIKE '%' || ${search} || '%'
             OR p.slug ILIKE '%' || ${search} || '%'
             OR b.name ILIKE '%' || ${search} || '%'
             OR EXISTS (
               SELECT 1 FROM commerce_product_variants search_variant
               WHERE search_variant.product_id = p.id
                 AND search_variant.sku ILIKE '%' || ${search} || '%'
             ))
      GROUP BY p.id, c.id, b.id
      ORDER BY p.updated_at DESC, p.id DESC
      LIMIT ${limit} OFFSET ${offset}
    `
    const [totals] = await sql`
      SELECT COUNT(*)::integer AS total
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id
      LEFT JOIN commerce_brands b ON b.id = p.brand_id
      WHERE (${status}::text IS NULL OR p.status = ${status})
        AND (${category}::text IS NULL OR c.slug = ${category})
        AND (${search} = '' OR p.title_fa ILIKE '%' || ${search} || '%'
             OR p.title_en ILIKE '%' || ${search} || '%'
             OR p.slug ILIKE '%' || ${search} || '%'
             OR b.name ILIKE '%' || ${search} || '%'
             OR EXISTS (
               SELECT 1 FROM commerce_product_variants search_variant
               WHERE search_variant.product_id = p.id
                 AND search_variant.sku ILIKE '%' || ${search} || '%'
             ))
    `
    const total = Number(totals?.total || 0)
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
  } catch (error) {
    dbError(error)
  }
})
