import { createHash } from 'node:crypto'
import { createError } from 'h3'
import type postgres from 'postgres'

type CatalogSql = postgres.Sql | postgres.TransactionSql

/**
 * Fingerprint the actual operational product state, not client-supplied fields.
 * Any edit to product metadata, images, prices, stock-on-hand, availability or
 * SKU list changes this fingerprint. A temporary stock_reserved hold does not.
 */
export async function catalogApprovalSnapshot(sql: CatalogSql, productId: string) {
  const [product] = await sql`
    SELECT p.id::text AS id, p.slug, p.title_fa, p.title_en,
      p.description_fa, p.specifications, p.kind, p.status,
      p.image_url, p.image_urls, p.category_id::text AS category_id,
      p.brand_id::text AS brand_id, c.is_active AS category_active
    FROM commerce_products p
    JOIN commerce_categories c ON c.id = p.category_id
    WHERE p.id = ${productId}::uuid LIMIT 1
  `
  if (!product) throw createError({ statusCode: 404, statusMessage: 'Product not found' })
  const variants = await sql`
    SELECT id::text AS id, sku, title, options,
      price_toman::text AS price_toman,
      sale_price_toman::text AS sale_price_toman,
      stock_on_hand, stock_reserved, is_active
    FROM commerce_product_variants
    WHERE product_id = ${productId}::uuid ORDER BY id
  `
  const model = {
    product: {
      id: product.id, slug: product.slug, title_fa: product.title_fa,
      title_en: product.title_en, description_fa: product.description_fa,
      specifications: product.specifications, kind: product.kind,
      status: product.status, image_url: product.image_url,
      image_urls: product.image_urls, category_id: product.category_id,
      brand_id: product.brand_id, category_active: product.category_active,
    },
    // stock_reserved is a transient operational hold, not a merchant edit.
    // Including it would revoke approvals on every new reservation.
    // stock_on_hand and all price/identity fields remain versioned.
    variants: variants.map(v => ({
      id: v.id, sku: v.sku, title: v.title, options: v.options,
      price_toman: v.price_toman, sale_price_toman: v.sale_price_toman,
      stock_on_hand: v.stock_on_hand, is_active: v.is_active,
    })),
  }
  const fingerprint = createHash('sha256').update(JSON.stringify(model)).digest('hex')
  const hasImage = typeof product.image_url === 'string' && product.image_url.trim().length > 0
  const hasSpecifications = product.specifications !== null &&
    typeof product.specifications === 'object' &&
    Object.keys(product.specifications as Record<string, unknown>).length > 0
  const validActiveVariants = variants.filter(v => v.is_active &&
    BigInt(String(v.sale_price_toman ?? v.price_toman)) > 0n &&
    Number(v.stock_on_hand) > Number(v.stock_reserved))
  const readyForReview = product.status === 'active' && product.category_active &&
    hasImage && hasSpecifications && validActiveVariants.length > 0
  return {
    fingerprint,
    ready_for_review: readyForReview,
    checks: {
      active_product: product.status === 'active' && Boolean(product.category_active),
      image_saved: hasImage,
      specifications_present: hasSpecifications,
      priced_and_available_variant: validActiveVariants.length > 0,
    },
    /** A matching technical snapshot is not proof of supplier authenticity. */
    product_id: productId,
  }
}

export async function latestCatalogApproval(sql: CatalogSql, productId: string, fingerprint: string) {
  const [event] = await sql`
    SELECT id::text AS id, action, fingerprint, supplier_name,
      supplier_reference, review_note, created_at::text AS created_at,
      admin_id::text AS admin_id
    FROM commerce_product_approval_events
    WHERE product_id = ${productId}::uuid
    ORDER BY id DESC LIMIT 1
  `
  return {
    status: !event ? 'unreviewed'
      : event.action === 'revoked' ? 'revoked'
      : event.fingerprint === fingerprint ? 'approved' : 'stale',
    event: event || null,
  }
}
