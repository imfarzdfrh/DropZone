// Read-only Phase 1 checks. Keep schema and product readiness separate from payment release.
export const REQUIRED_TABLES = Object.freeze([
  'commerce_categories',
  'commerce_brands',
  'commerce_products',
  'commerce_product_variants',
  'commerce_customers',
  'commerce_admins',
  'commerce_cart_sessions',
  'commerce_cart_items',
  'commerce_customer_credentials',
  'commerce_customer_sessions',
  'commerce_customer_auth_attempts',
  'commerce_customer_action_tokens',
  'commerce_customer_action_attempts',
])

export const REQUIRED_COLUMNS = Object.freeze([
  'commerce_products.image_url',
  'commerce_products.image_urls',
  'commerce_cart_sessions.customer_id',
  'commerce_customer_credentials.email_verified_at',
  'commerce_customers.bio',
])

export function assessPhase1Schema(tables, columns) {
  const knownTables = new Set(tables)
  const knownColumns = new Set(columns)
  const missing_tables = REQUIRED_TABLES.filter(name => !knownTables.has(name))
  const missing_columns = REQUIRED_COLUMNS.filter(name => !knownColumns.has(name))
  return {
    ready: missing_tables.length === 0 && missing_columns.length === 0,
    missing_tables,
    missing_columns,
  }
}

export function assessPhase1Catalog(counts) {
  const candidates = Number(counts.catalog_candidates || 0)
  const stocked = Number(counts.in_stock_products || 0)
  const priced = Number(counts.priced_in_stock_products || 0)
  const missingCover = Number(counts.products_without_cover || 0)
  const unpriced = Number(counts.unpriced_in_stock_products || 0)
  return {
    published_products: Number(counts.published_products || 0),
    in_stock_products: stocked,
    priced_in_stock_products: priced,
    unpriced_in_stock_products: unpriced,
    products_without_cover: missingCover,
    catalog_candidates: candidates,
    has_candidates: candidates > 0,
    // A candidate still needs manual verification of pricing, image licensing,
    // warranty, fulfillment and source of inventory. Never infer sale approval.
    manual_product_approval_required: true,
  }
}
