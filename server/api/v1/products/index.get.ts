import { defineEventHandler, getQuery, createError } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'

function readFilter(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const filter = value.trim()
  return filter ? filter.slice(0, maxLength) : null
}

function readPage(value: unknown): number {
  if (typeof value !== 'string' || !/^[1-9]\d{0,5}$/.test(value)) return 1
  return Math.min(Number(value), 100000)
}

function readLimit(value: unknown): number {
  if (typeof value !== 'string' || !/^\d{1,3}$/.test(value)) return 12
  return Math.min(Math.max(Number(value), 1), 48)
}

/**
 * Public endpoint: only ACTIVE products and ACTIVE variants are visible.
 * Price is returned as a string in TOMAN to avoid losing integer precision.
 * Example: GET /api/v1/products?category=monitors&brand=asus&page=1
 */
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const category = readFilter(query.category, 64)
  const brand = readFilter(query.brand, 64)
  const search = readFilter(query.q, 100)
  const page = readPage(query.page)
  const limit = readLimit(query.limit)
  const offset = (page - 1) * limit

  try {
    const sql = useCommerceDb()

    const items = await sql`
      SELECT
        p.id::text AS id,
        p.slug,
        p.title_fa,
        p.title_en,
        p.description_fa,
        p.image_url,
        p.kind,
        c.slug AS category_slug,
        c.name_fa AS category_name_fa,
        b.slug AS brand_slug,
        b.name AS brand_name,
        COALESCE(BOOL_OR(v.sku LIKE 'DZ-CAT-%'), false) AS curated_seed,
        MIN(NULLIF(COALESCE(v.sale_price_toman, v.price_toman), 0))::text AS starting_price_toman,
        COALESCE(SUM(GREATEST(v.stock_on_hand - v.stock_reserved, 0)), 0)::integer AS available_units
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
      LEFT JOIN commerce_brands b ON b.id = p.brand_id
      LEFT JOIN commerce_product_variants v
        ON v.product_id = p.id AND v.is_active = true
      WHERE
        p.status = 'active'
        AND (${category}::text IS NULL OR c.slug = ${category})
        AND (${brand}::text IS NULL OR b.slug = ${brand})
        AND (
          ${search}::text IS NULL
          OR p.title_fa ILIKE '%' || ${search} || '%'
          OR p.title_en ILIKE '%' || ${search} || '%'
          OR p.slug ILIKE '%' || ${search} || '%'
        )
      GROUP BY p.id, c.id, b.id
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT ${limit} OFFSET ${offset}
    `

    const totals = await sql`
      SELECT COUNT(*)::integer AS total
      FROM commerce_products p
      JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
      LEFT JOIN commerce_brands b ON b.id = p.brand_id
      WHERE
        p.status = 'active'
        AND (${category}::text IS NULL OR c.slug = ${category})
        AND (${brand}::text IS NULL OR b.slug = ${brand})
        AND (
          ${search}::text IS NULL
          OR p.title_fa ILIKE '%' || ${search} || '%'
          OR p.title_en ILIKE '%' || ${search} || '%'
          OR p.slug ILIKE '%' || ${search} || '%'
        )
    `

    const total = Number(totals[0]?.total ?? 0)
    return {
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      currency: 'IRT',
      amountUnit: 'toman',
    }
  } catch (error) {
    console.error('[commerce] product listing failed', error)
    throw createError({ statusCode: 503, statusMessage: 'Catalog temporarily unavailable' })
  }
})
