import { createError } from 'h3'

export function invalid(message: string): never {
  throw createError({ statusCode: 400, statusMessage: message })
}

export function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid('Expected JSON object')
  return value as Record<string, unknown>
}

export function requiredText(value: unknown, field: string, max = 200): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    return invalid(`Invalid ${field}`)
  }
  return value.trim()
}

export function optionalText(value: unknown, field: string, max = 3000): string | null {
  if (value === '' || value === null || value === undefined) return null
  if (typeof value !== 'string' || value.trim().length > max) return invalid(`Invalid ${field}`)
  return value.trim() || null
}

export function slug(value: unknown, field: string): string {
  const str = requiredText(value, field, 100)
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(str)) return invalid(`Invalid ${field}`)
  return str
}

export function uuid(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return invalid(`Invalid ${field}`)
  return value
}

export function money(value: unknown, field: string, nullable = false): string | null {
  if (nullable && (value === null || value === '' || value === undefined)) return null
  const str = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value
  if (typeof str !== 'string' || !/^(0|[1-9][0-9]{0,12})$/.test(str)) return invalid(`Invalid ${field}`)
  return str
}

export function stock(value: unknown, field: string): number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 1_000_000) return invalid(`Invalid ${field}`)
  return value as number
}

export function boolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') return invalid(`Invalid ${field}`)
  return value
}

export function kind(value: unknown): 'physical' | 'digital' {
  if (value !== 'physical' && value !== 'digital') return invalid('Invalid product kind')
  return value
}

export function status(value: unknown): 'draft' | 'active' | 'archived' {
  if (value !== 'draft' && value !== 'active' && value !== 'archived') return invalid('Invalid product status')
  return value
}

export function record(value: unknown, field: string): Record<string, string | number | boolean | null> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid(`Invalid ${field}`)
  const obj = value as Record<string, unknown>
  if (Object.keys(obj).length > 35 || JSON.stringify(value).length > 5000) return invalid(`${field} is too large`)
  for (const [key, entry] of Object.entries(obj)) {
    if (key.length > 100 || !/^[a-zA-Z0-9_ -]+$/.test(key) || ['__proto__', 'prototype', 'constructor'].includes(key)) return invalid(`Invalid ${field} key`)
    if (entry !== null && typeof entry !== 'string' && typeof entry !== 'number' && typeof entry !== 'boolean') return invalid(`Invalid ${field} entry`)
    if (typeof entry === 'string' && entry.length > 500) return invalid(`Invalid ${field} entry`)
    if (typeof entry === 'number' && !Number.isFinite(entry)) return invalid(`Invalid ${field} entry`)
  }
  return obj as Record<string, string | number | boolean | null>
}

export function imageUrl(value: unknown): string | null {
  const valueString = optionalText(value, 'image_url', 1000)
  if (!valueString) return null
  try {
    const url = new URL(valueString)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return invalid('Image URL must use HTTPS or HTTP')
    if (url.username || url.password) return invalid('Image URL cannot include credentials')
  } catch {
    return invalid('Invalid image URL')
  }
  return valueString
}

export function productImages(value: unknown, legacyCover: unknown): string[] {
  const entries = value === undefined
    ? (legacyCover ? [legacyCover] : [])
    : value
  if (!Array.isArray(entries) || entries.length > 6) return invalid('A product may have at most 6 images')
  const results: string[] = []
  for (const entry of entries) {
    if (typeof entry !== 'string' || entry.length > 1000 || !entry.trim()) return invalid('Invalid product image')
    const url = entry.trim()
    // Image URLs from the authenticated uploader are served by the media endpoint.
    if (!/^\/api\/v1\/product-media\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|png|webp)$/.test(url)) {
      imageUrl(url)
    }
    if (results.includes(url)) return invalid('Duplicate product image')
    results.push(url)
  }
  return results
}

export function productPayload(body: unknown) {
  const obj = objectBody(body)
  const brandSlug = optionalText(obj.brand_slug, 'brand_slug', 100)
  const images = productImages(obj.image_urls, obj.image_url)
  if (brandSlug) slug(brandSlug, 'brand_slug')
  return {
    slug: slug(obj.slug, 'slug'),
    category_slug: slug(obj.category_slug, 'category_slug'),
    brand_slug: brandSlug,
    title_fa: requiredText(obj.title_fa, 'title_fa', 250),
    title_en: optionalText(obj.title_en, 'title_en', 250),
    description_fa: optionalText(obj.description_fa, 'description_fa', 10000),
    image_url: images[0] || null,
    image_urls: images,
    kind: kind(obj.kind),
    status: status(obj.status),
    specifications: record(obj.specifications ?? {}, 'specifications'),
  }
}

export function variantPayload(body: unknown) {
  const obj = objectBody(body)
  const price = money(obj.price_toman, 'price_toman')!
  const sale = money(obj.sale_price_toman, 'sale_price_toman', true)
  if (sale !== null && BigInt(sale) > BigInt(price)) return invalid('Sale price exceeds regular price')
  const sku = requiredText(obj.sku, 'sku', 100)
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(sku)) return invalid('Invalid SKU')
  return {
    sku,
    title: requiredText(obj.title, 'variant title', 150),
    price_toman: price,
    sale_price_toman: sale,
    stock_on_hand: stock(obj.stock_on_hand, 'stock_on_hand'),
    is_active: boolean(obj.is_active, 'is_active'),
    options: record(obj.options ?? {}, 'options'),
  }
}

export function pageArgs(query: Record<string, unknown>) {
  const pageRaw = typeof query.page === 'string' ? query.page : '1'
  const limitRaw = typeof query.limit === 'string' ? query.limit : '15'
  const page = /^[1-9][0-9]{0,4}$/.test(pageRaw) ? Math.min(Number(pageRaw), 10000) : 1
  const limit = /^[1-9][0-9]{0,2}$/.test(limitRaw) ? Math.min(Number(limitRaw), 50) : 15
  return { page, limit, offset: (page - 1) * limit }
}

/**
 * Product/database CHECK errors are expected validation failures, not outages.
 * Never echo raw SQL, values or database error details to the browser.
 * Constraint names are shown only through authenticated admin endpoints.
 */
export function adminCheckMessage(constraint: unknown): string {
  const name = typeof constraint === 'string' && /^[a-z][a-z0-9_]{0,90}$/.test(constraint)
    ? constraint : null
  switch (name) {
    case 'commerce_product_variants_sale_price_toman_check':
      return 'Discounted price must be zero or greater and cannot exceed regular price.'
    case 'commerce_product_variants_price_toman_check':
      return 'Regular price cannot be negative.'
    case 'commerce_product_variants_stock_on_hand_check':
    case 'commerce_product_variants_stock_reserved_check':
      return 'Stock must be valid; reserved stock cannot exceed on-hand stock.'
    case 'commerce_products_specifications_check':
    case 'commerce_product_variants_options_check':
      return 'Specifications and variant options must be JSON objects.'
    case 'commerce_products_slug_check':
    case 'commerce_categories_slug_check':
    case 'commerce_brands_slug_check':
      return 'Product, brand and category slugs must be lowercase English with hyphens only.'
    case 'commerce_products_kind_check':
      return 'Product kind must be physical or digital.'
    case 'commerce_products_status_check':
      return 'Product status must be draft, active or archived.'
    default:
      return name ? `Database rule failed: ${name}` : 'Database rule failed; inspect server logs for the constraint name.'
  }
}

export function dbError(error: unknown): never {
  if (error && typeof error === 'object') {
    if ('statusCode' in error) throw error
    if ('code' in error && error.code === '23505') {
      throw createError({ statusCode: 409, statusMessage: 'Duplicate slug, SKU or record' })
    }
    if ('code' in error && error.code === '23514') {
      const info = error as { constraint_name?: unknown; table_name?: unknown }
      const constraint = info.constraint_name
      // Only non-sensitive identifiers in logs. PostgreSQL error.detail may contain submitted data.
      console.error('[commerce-admin] check constraint rejected request', {
        constraint: typeof constraint === 'string' ? constraint : 'unknown',
        table: typeof info.table_name === 'string' ? info.table_name : 'unknown',
      })
      throw createError({ statusCode: 422, statusMessage: adminCheckMessage(constraint) })
    }
    if ('code' in error && error.code === '23503') {
      throw createError({ statusCode: 409, statusMessage: 'Referenced record does not exist' })
    }
  }
  console.error('[commerce-admin] database operation failed', error)
  throw createError({ statusCode: 503, statusMessage: 'Admin service temporarily unavailable' })
}
