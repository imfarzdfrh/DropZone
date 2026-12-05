import { createHash, randomBytes } from 'node:crypto'
import { createError, getCookie, getHeader, getRequestURL, setCookie, setHeader, type H3Event } from 'h3'
import type postgres from 'postgres'
import { useCommerceDb } from './commerce-db'
import { currentCustomer } from './customer-auth'

const COOKIE = 'dz_commerce_cart'
const MAX_AGE = 30 * 24 * 60 * 60
const TOKEN_RE = /^[a-zA-Z0-9_-]{43}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const CART_MAX_QUANTITY = 20
export const CART_MAX_LINES = 30
type CartSql = postgres.Sql | postgres.TransactionSql

export function validCartVariantId(value: unknown): string {
  if (typeof value !== 'string' || !UUID_RE.test(value)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid variant ID' })
  }
  return value
}
export function cartQuantity(value: unknown, allowZero = false): number {
  if (typeof value !== 'number' || !Number.isInteger(value) ||
    value < (allowZero ? 0 : 1) || value > CART_MAX_QUANTITY) {
    throw createError({ statusCode: 400, statusMessage: 'Quantity must be between 1 and 20' })
  }
  return value
}
export function noStore(event: H3Event) {
  setHeader(event, 'Cache-Control', 'private, no-store')
}
export function requireCartOrigin(event: H3Event) {
  const origin = getHeader(event, 'origin')
  const expected = getRequestURL(event).origin
  if (!origin || origin !== expected) {
    throw createError({ statusCode: 403, statusMessage: 'Cross-origin cart mutation rejected' })
  }
}
function tokenHash(value: string) {
  return createHash('sha256').update(value).digest('hex')
}
function cartSchemaFailure(error: unknown): never {
  const detail = error as { code?: string; query?: string }
  const query = detail?.query || ''
  const missingCartOwner = detail?.code === '42703' &&
    query.includes('commerce_cart_sessions') && query.includes('customer_id')
  const missingCartFoundation = detail?.code === '42P01' &&
    /commerce_(cart_sessions|cart_items|customer_sessions|customer_credentials|customers)/.test(query)
  if (missingCartOwner || missingCartFoundation) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Commerce cart database schema is incomplete. Apply 004_live_carts.sql followed by 005_customer_auth.sql. Existing cart data is preserved.',
    })
  }
  throw error
}

// The ownership lookup and every subsequent cart read/write must share one transaction.
// Lock the matching row while its ownership predicate is still true.
export async function cartSession(event: H3Event, sql: postgres.TransactionSql, create = false): Promise<string | null> {
  try {
    const customer = await currentCustomer(event, sql)
    if (customer) {
      const [owned] = await sql`
        SELECT id::text AS id FROM commerce_cart_sessions
        WHERE customer_id = ${customer.id}::uuid LIMIT 1 FOR UPDATE
      `
      if (owned) return String(owned.id)
      if (!create) return null
      const token = randomBytes(32).toString('base64url')
      const [created] = await sql`
        INSERT INTO commerce_cart_sessions (token_hash, expires_at, customer_id)
        VALUES (${tokenHash(token)}, now() + interval '30 days', ${customer.id}::uuid)
        ON CONFLICT (customer_id) WHERE customer_id IS NOT NULL
        DO UPDATE SET expires_at = GREATEST(commerce_cart_sessions.expires_at, EXCLUDED.expires_at)
        RETURNING id::text AS id
      `
      return String(created!.id)
    }
    const cookie = getCookie(event, COOKIE)
    if (cookie && TOKEN_RE.test(cookie)) {
      const [existing] = await sql`
        SELECT id::text AS id FROM commerce_cart_sessions
        WHERE token_hash = ${tokenHash(cookie)} AND customer_id IS NULL AND expires_at > clock_timestamp()
        LIMIT 1 FOR UPDATE
      `
      if (existing) return String(existing.id)
    }
    if (!create) return null

    const token = randomBytes(32).toString('base64url')
    const [session] = await sql`
      INSERT INTO commerce_cart_sessions (token_hash, expires_at, customer_id)
      VALUES (${tokenHash(token)}, now() + interval '30 days', NULL)
      RETURNING id::text AS id
    `
    if (!session) throw createError({ statusCode: 503, statusMessage: 'Could not start cart session' })
    setCookie(event, COOKIE, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: MAX_AGE,
    })
    return String(session.id)
  } catch (error) {
    cartSchemaFailure(error)
  }
}
/** All prices and stock are recalculated from Postgres. Cart never reserves inventory or creates orders. */
export async function cartSnapshot(sql: CartSql, cartId: string | null) {
  try {
    const data = cartId
      ? await sql`
        SELECT ci.variant_id::text AS variant_id, ci.quantity,
          p.id::text AS product_id, p.slug, p.title_fa, p.title_en, p.image_url, p.kind,
          v.sku, v.title AS variant_title,
          v.price_toman::text AS regular_price_toman,
          v.sale_price_toman::text AS sale_price_toman,
          GREATEST(v.stock_on_hand - v.stock_reserved, 0)::integer AS available_units,
          (p.status = 'active' AND v.is_active = true AND c.is_active = true) AS is_active
        FROM commerce_cart_items ci
        JOIN commerce_product_variants v ON v.id = ci.variant_id
        JOIN commerce_products p ON p.id = v.product_id
        JOIN commerce_categories c ON c.id = p.category_id
        WHERE ci.cart_id = ${cartId}::uuid
        ORDER BY ci.created_at, ci.variant_id
      `
      : []
    const items = data.map((row) => {
      const listPrice = String(row.regular_price_toman)
      const salePrice = row.sale_price_toman === null ? null : String(row.sale_price_toman)
      const unitPrice = salePrice !== null && BigInt(salePrice) < BigInt(listPrice) ? salePrice : listPrice
      const quantity = Number(row.quantity)
      const availableUnits = Number(row.available_units)
      return {
        variant_id: String(row.variant_id),
        quantity,
        product_id: String(row.product_id),
        slug: String(row.slug),
        title_fa: String(row.title_fa),
        title_en: row.title_en === null ? null : String(row.title_en),
        image_url: row.image_url === null ? null : String(row.image_url),
        kind: String(row.kind) as 'physical' | 'digital',
        sku: String(row.sku),
        variant_title: String(row.variant_title),
        regular_price_toman: listPrice,
        sale_price_toman: salePrice,
        unit_price_toman: unitPrice,
        line_total_toman: (BigInt(unitPrice) * BigInt(quantity)).toString(),
        available_units: availableUnits,
        is_available: Boolean(row.is_active) && BigInt(unitPrice) > 0n && quantity <= availableUnits,
      }
    })
    const subtotal = items.reduce((sum, item) => sum + BigInt(item.line_total_toman), BigInt(0))
    return {
      data: {
        items,
        count: items.reduce((sum, item) => sum + item.quantity, 0),
        subtotal_toman: subtotal.toString(),
        has_inventory_issues: items.some((item) => !item.is_available),
        can_checkout: false as const,
      },
      amountUnit: 'toman' as const,
      currency: 'IRT' as const,
    }
  } catch (error) {
    cartSchemaFailure(error)
  }
}
export function cartDb() { return useCommerceDb() }
