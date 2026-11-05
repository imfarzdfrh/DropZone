// Demo-only seed for the curated development catalog.
// Preview: node --env-file=.env scripts/seed-demo-catalog-prices.mjs
// Apply:   node --env-file=.env scripts/seed-demo-catalog-prices.mjs --apply --confirm=dropzone_dev
// Never run in production or a public sales environment.
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import postgres from 'postgres'
import { DEMO_CATALOG_PRICES_TOMAN, demoStockForSku } from './demo-catalog-price-guide.mjs'

const argumentsList = process.argv.slice(2)
const valid = ['--apply', '--confirm=dropzone_dev', '--all']
if (argumentsList.some(value => !valid.includes(value))) {
  console.error('Usage: node --env-file=.env scripts/seed-demo-catalog-prices.mjs [--all] [--apply --confirm=dropzone_dev]')
  process.exit(2)
}
const apply = argumentsList.includes('--apply')
if (apply !== argumentsList.includes('--confirm=dropzone_dev')) {
  console.error('Applying requires both --apply and --confirm=dropzone_dev.')
  process.exit(2)
}
if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run in production mode.')
  process.exit(2)
}
const input = process.env.DATABASE_URL
let parsed
try { parsed = new URL(input) } catch { /* missing or malformed URL */ }
if (!parsed || !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) ||
    parsed.port !== '5434' || parsed.pathname !== '/dropzone_dev') {
  console.error('This seed is restricted to local PostgreSQL host port 5434 and /dropzone_dev. No changes made.')
  process.exit(2)
}

// Never print the URL or any credential in logs.
const sql = postgres(input, { max: 1, connect_timeout: 5, prepare: false })
try {
  const rows = await sql`
    SELECT v.id::text AS id, v.sku, v.price_toman::text AS price_toman,
      v.sale_price_toman::text AS sale_price_toman,
      v.stock_on_hand, v.stock_reserved, v.is_active,
      p.slug, p.title_fa AS product_title, p.status AS product_status,
      c.is_active AS category_active
    FROM commerce_product_variants v
    JOIN commerce_products p ON p.id = v.product_id
    JOIN commerce_categories c ON c.id = p.category_id
    WHERE v.sku LIKE 'DZ-CAT-%'
    ORDER BY p.slug, v.sku
  `
  const proposal = []
  let protectedRows = 0
  let unmapped = 0
  for (const row of rows) {
    const candidatePrice = DEMO_CATALOG_PRICES_TOMAN.get(row.slug)
    if (!candidatePrice) { unmapped++; continue }
    // Keep manually edited SKUs, discounts, reserved stock, and unpublished products untouched.
    if (row.price_toman !== '0' || row.sale_price_toman !== null ||
        row.stock_on_hand !== 0 || row.stock_reserved !== 0 ||
        !row.is_active || row.product_status !== 'active' || !row.category_active) {
      protectedRows++
      continue
    }
    const amount = demoStockForSku(row.sku)
    if (amount === null) continue
    proposal.push({
      id: row.id, slug: row.slug, sku: row.sku, product: row.product_title,
      price_toman: candidatePrice, stock: amount,
    })
  }
  const format = n => new Intl.NumberFormat('fa-IR').format(BigInt(n))
  console.log('DEMO-ONLY PREVIEW — not supplier quotes, not actual availability, checkout stays disabled.')
  console.log('Database: local /dropzone_dev on port 5434')
  console.log(JSON.stringify({
    curated_variants_found: rows.length,
    proposed_updates: proposal.length,
    protected_existing_or_inactive: protectedRows,
    unmatched_models: unmapped,
    suggested_stock_per_sku: 'deterministic 2 or 3',
    scope: 'zero-price, zero-stock, unreserved, active DZ-CAT-* only',
    mode: apply ? 'APPLY' : 'READ_ONLY_PREVIEW',
  }, null, 2))
  for (const item of (argumentsList.includes('--all') ? proposal : proposal.slice(0, 16))) {
    console.log(item.sku + ' | ' + item.product + ' | ' + format(item.price_toman) + ' تومان | ' + item.stock + ' عدد')
  }
  if (proposal.length > 16 && !argumentsList.includes('--all')) {
    console.log('Use --all to view every price before applying.')
  }
  if (!apply || proposal.length === 0) {
    if (!apply) console.log('Nothing was changed. Review prices and back up /dropzone_dev before applying.')
  } else {
    // Local, user-readable row snapshot for audit/restore assistance. Never committed to Git.
    const dir = join(homedir(), '.local', 'share', 'dropzone-demo-catalog')
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    const filename = join(dir, 'before-seed-' +
      new Date().toISOString().replace(/[:.]/g, '-') + '-' +
      createHash('sha256').update(JSON.stringify(proposal.map(x => x.id))).digest('hex').slice(0, 8) + '.json')
    writeFileSync(filename, JSON.stringify({
      created_at: new Date().toISOString(),
      database: 'local/dropzone_dev:5434',
      rows_before_change: rows.filter(row => proposal.some(change => change.id === row.id)),
      proposed_changes: proposal,
    }, null, 2), { flag: 'wx', mode: 0o600 })
    console.log('Local row snapshot saved: ' + filename)
    const changed = await sql.begin(async tx => {
      let count = 0
      for (const item of proposal) {
        // The WHERE conditions are repeated in the update for concurrency safety.
        const result = await tx`
          UPDATE commerce_product_variants AS v
          SET price_toman = ${item.price_toman}::bigint,
            stock_on_hand = ${item.stock},
            updated_at = now()
          WHERE v.id = ${item.id}::uuid AND v.sku = ${item.sku}
            AND v.price_toman = 0 AND v.sale_price_toman IS NULL
            AND v.stock_on_hand = 0 AND v.stock_reserved = 0 AND v.is_active = true
            AND EXISTS (
              SELECT 1 FROM commerce_products p
              JOIN commerce_categories c ON c.id = p.category_id
              WHERE p.id = v.product_id AND p.slug = ${item.slug}
                AND p.status = 'active' AND c.is_active = true
            )
          RETURNING v.id
        `
        if (result.length !== 1) throw new Error('A product was changed concurrently; transaction rolled back.')
        count++
      }
      return count
    })
    console.log('Applied ' + changed + ' demo-only price/stock changes. No original price or stock was overwritten.')
    console.log('Do NOT enable real checkout until every price and stock quantity is confirmed.')
  }
} catch (error) {
  // Do not reveal connection-string credentials or raw SQL errors.
  console.error(error instanceof Error && /concurrently/.test(error.message)
    ? 'Concurrent update detected; all changes were rolled back.'
    : 'Demo catalog seed failed. Verify local database schema, login, and connection; no partial transaction committed.')
  process.exitCode = 1
} finally {
  await sql.end({ timeout: 2 })
}
