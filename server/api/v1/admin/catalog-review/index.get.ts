import { defineEventHandler, getQuery, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { dbError, pageArgs } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

const ISSUE_FILTERS = new Set([
  'all', 'missing_photo', 'missing_specs', 'no_priced_stock', 'curated_seed', 'inactive',
])

/**
 * Read-only review queue: derived from actual PostgreSQL rows.
 * All counts are *diagnostics*, never evidence that a seller checked sourcing,
 * the accuracy of stock/prices, image rights, or actual order fulfilment.
 */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const query = getQuery(event)
  const { page, limit, offset } = pageArgs(query)
  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : ''
  const requestedIssue = typeof query.issue === 'string' ? query.issue : 'all'
  const issue = ISSUE_FILTERS.has(requestedIssue) ? requestedIssue : 'all'
  try {
    const sql = useCommerceDb()
    const [result] = await sql`
      WITH catalog AS (
        SELECT
          p.id::text AS id, p.slug, p.title_fa, p.title_en, p.kind, p.status,
          p.image_url, p.updated_at::text AS updated_at,
          c.slug AS category_slug, c.name_fa AS category_name, c.is_active AS category_active,
          b.name AS brand_name,
          NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NULL AS missing_photo,
          p.specifications IS NULL OR p.specifications = '{}'::jsonb AS missing_specs,
          COUNT(v.id)::integer AS variant_count,
          COUNT(v.id) FILTER (WHERE v.is_active)::integer AS active_variant_count,
          COALESCE(BOOL_OR(v.is_active AND COALESCE(v.sale_price_toman, v.price_toman) > 0
            AND v.stock_on_hand > v.stock_reserved), false) AS has_priced_stock,
          COALESCE(BOOL_OR(v.sku LIKE 'DZ-CAT-%'), false) AS curated_seed
        FROM commerce_products p
        JOIN commerce_categories c ON c.id = p.category_id
        LEFT JOIN commerce_brands b ON b.id = p.brand_id
        LEFT JOIN commerce_product_variants v ON v.product_id = p.id
        GROUP BY p.id, c.id, b.id
      ),
      filtered AS (
        SELECT * FROM catalog
        WHERE (${search} = '' OR slug ILIKE '%' || ${search} || '%'
          OR title_fa ILIKE '%' || ${search} || '%'
          OR COALESCE(title_en, '') ILIKE '%' || ${search} || '%'
          OR COALESCE(brand_name, '') ILIKE '%' || ${search} || '%')
          AND (
            ${issue} = 'all'
            OR (${issue} = 'missing_photo' AND missing_photo)
            OR (${issue} = 'missing_specs' AND missing_specs)
            OR (${issue} = 'no_priced_stock' AND NOT has_priced_stock)
            OR (${issue} = 'curated_seed' AND curated_seed)
            OR (${issue} = 'inactive' AND (status <> 'active' OR NOT category_active))
          )
      )
      SELECT
        (SELECT COUNT(*)::integer FROM catalog) AS total_products,
        (SELECT COUNT(*)::integer FROM catalog WHERE status = 'active' AND category_active) AS active_products,
        (SELECT COUNT(*)::integer FROM catalog WHERE missing_photo) AS missing_photo_count,
        (SELECT COUNT(*)::integer FROM catalog WHERE missing_specs) AS missing_specs_count,
        (SELECT COUNT(*)::integer FROM catalog WHERE NOT has_priced_stock) AS no_priced_stock_count,
        (SELECT COUNT(*)::integer FROM catalog WHERE curated_seed) AS curated_seed_count,
        (SELECT COUNT(*)::integer FROM catalog
          WHERE status = 'active' AND category_active AND NOT missing_photo AND has_priced_stock
          ) AS visual_catalog_candidates,
        (SELECT COUNT(*)::integer FROM filtered) AS filtered_total,
        (SELECT COALESCE(jsonb_agg(ordered), '[]'::jsonb) FROM (
          SELECT * FROM filtered ORDER BY updated_at DESC, id DESC
          LIMIT ${limit} OFFSET ${offset}
        ) ordered) AS data
    `
    const total = Number(result?.filtered_total || 0)
    return {
      data: result?.data || [],
      summary: {
        total_products: Number(result?.total_products || 0),
        active_products: Number(result?.active_products || 0),
        missing_photo: Number(result?.missing_photo_count || 0),
        missing_specs: Number(result?.missing_specs_count || 0),
        no_priced_stock: Number(result?.no_priced_stock_count || 0),
        curated_seed: Number(result?.curated_seed_count || 0),
        visual_catalog_candidates: Number(result?.visual_catalog_candidates || 0),
        verified_for_public_sales: 0,
      },
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      note: 'Curated seed models are not verified goods; even a positive price and stock do not prove authenticity, supplier approval, or readiness for live payment.',
    }
  } catch (error) {
    dbError(error)
  }
})
