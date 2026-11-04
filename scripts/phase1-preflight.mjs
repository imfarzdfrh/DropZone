// Usage: node --env-file=.env scripts/phase1-preflight.mjs
// This audit uses SELECT statements only. It never runs migrations or changes inventory.
import postgres from 'postgres'
import { assessPhase1Schema, assessPhase1Catalog } from './phase1-checks.mjs'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('Phase 1 preflight: DATABASE_URL missing (read-only audit was not run).')
  process.exitCode = 2
} else {
  const sql = postgres(databaseUrl, { max: 1, connect_timeout: 5, prepare: false })
  try {
    const tableRows = await sql.unsafe(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'"
    )
    const columnRows = await sql.unsafe(
      'SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()'
    )
    const schema = assessPhase1Schema(
      tableRows.map(row => row.table_name),
      columnRows.map(row => row.table_name + '.' + row.column_name),
    )
    let catalog = null
    if (schema.ready) {
      const [counts] = await sql.unsafe([
        'SELECT',
        "  (SELECT COUNT(*)::integer FROM commerce_products p JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true WHERE p.status = 'active') AS published_products,",
        "  (SELECT COUNT(DISTINCT p.id)::integer FROM commerce_products p JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true JOIN commerce_product_variants v ON v.product_id = p.id WHERE p.status = 'active' AND v.is_active = true AND v.stock_on_hand > v.stock_reserved) AS in_stock_products,",
        "  (SELECT COUNT(DISTINCT p.id)::integer FROM commerce_products p JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true JOIN commerce_product_variants v ON v.product_id = p.id WHERE p.status = 'active' AND v.is_active = true AND v.stock_on_hand > v.stock_reserved AND COALESCE(v.sale_price_toman, v.price_toman) > 0) AS priced_in_stock_products,",
        "  (SELECT COUNT(DISTINCT p.id)::integer FROM commerce_products p JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true JOIN commerce_product_variants v ON v.product_id = p.id WHERE p.status = 'active' AND v.is_active = true AND v.stock_on_hand > v.stock_reserved AND COALESCE(v.sale_price_toman, v.price_toman) = 0) AS unpriced_in_stock_products,",
        "  (SELECT COUNT(*)::integer FROM commerce_products p JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true WHERE p.status = 'active' AND NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NULL) AS products_without_cover,",
        "  (SELECT COUNT(DISTINCT p.id)::integer FROM commerce_products p JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true JOIN commerce_product_variants v ON v.product_id = p.id WHERE p.status = 'active' AND v.is_active = true AND v.stock_on_hand > v.stock_reserved AND COALESCE(v.sale_price_toman, v.price_toman) > 0 AND NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NOT NULL) AS catalog_candidates",
      ].join('\n'))
      catalog = assessPhase1Catalog(counts)
    }
    const authEnabled = process.env.NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED === 'true' &&
      process.env.NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED === 'true'
    const accountOrigin = process.env.DROPZONE_ACCOUNT_ORIGIN || ''
    const mailConfigured = Boolean(process.env.DROPZONE_RESEND_API_KEY &&
      process.env.DROPZONE_MAIL_FROM && /^https:\/\/[^/]+$/.test(accountOrigin))
    const readyForUat = schema.ready && Boolean(catalog?.has_candidates) && authEnabled
    const blockers = [
      ...(!schema.ready ? ['Database schema incomplete: inspect missing tables/columns before applying reviewed migrations'] : []),
      ...(!catalog?.has_candidates ? ['No priced, stocked, image-backed active product candidates verified in this database'] : []),
      ...(!authEnabled ? ['Real customer auth is not explicitly enabled in this environment'] : []),
      ...(!mailConfigured ? ['Verified account email delivery is not configured/tested'] : []),
      'Manual inventory, price, image-rights and customer-flow UAT required',
      'Real checkout and payment remain disabled; this audit never approves public sales',
    ]
    console.log(JSON.stringify({
      audit: 'dropzone-phase1-read-only',
      schema,
      catalog,
      customer_auth_enabled: authEnabled,
      account_email_transport_configured: mailConfigured,
      ready_for_phase1_uat: readyForUat,
      ready_for_public_sales: false,
      blockers,
    }, null, 2))
    if (!readyForUat) process.exitCode = 1
  } catch {
    // Do not echo DATABASE_URL, SQL driver errors or potentially sensitive credentials.
    console.error('Phase 1 preflight could not inspect PostgreSQL. Check connectivity and read permissions.')
    process.exitCode = 2
  } finally {
    await sql.end({ timeout: 1 })
  }
}
