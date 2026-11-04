import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../../utils/admin-guard'
import { dbError, invalid, money, objectBody, stock, uuid } from '../../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../../utils/commerce-db'

interface BatchItem {
  id: string
  revision: string
  price_toman?: string
  sale_price_toman?: string | null
  stock_on_hand?: number
}

/**
 * Atomic bulk SKU update. Each row must carry the exact version returned by
 * the authenticated listing so a second admin cannot be silently overwritten.
 */
export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const body = objectBody(await readBody(event))
  if (body.confirm !== true || !Array.isArray(body.items) ||
      body.items.length === 0 || body.items.length > 50) {
    return invalid('Confirm a batch of 1 to 50 SKUs')
  }
  const seen = new Set<string>()
  const items: BatchItem[] = body.items.map((input: unknown) => {
    const row = objectBody(input)
    const allowed = ['id', 'revision', 'price_toman', 'sale_price_toman', 'stock_on_hand']
    if (Object.keys(row).some(key => !allowed.includes(key))) return invalid('Unexpected inventory field')
    const id = uuid(row.id, 'id')
    if (seen.has(id)) return invalid('Duplicate SKU in batch')
    seen.add(id)
    if (typeof row.revision !== 'string' || row.revision.length < 10 || row.revision.length > 80) {
      return invalid('Invalid inventory version')
    }
    const hasPrice = Object.hasOwn(row, 'price_toman')
    const hasSale = Object.hasOwn(row, 'sale_price_toman')
    const hasStock = Object.hasOwn(row, 'stock_on_hand')
    if (!hasPrice && !hasSale && !hasStock) return invalid('No inventory changes provided')
    return {
      id,
      revision: row.revision,
      ...(hasPrice ? { price_toman: money(row.price_toman, 'price_toman')! } : {}),
      ...(hasSale ? { sale_price_toman: money(row.sale_price_toman, 'sale_price_toman', true) } : {}),
      ...(hasStock ? { stock_on_hand: stock(row.stock_on_hand, 'stock_on_hand') } : {}),
    }
  })
  // Fixed lock order prevents concurrent batch edits from deadlocking.
  items.sort((a, b) => a.id.localeCompare(b.id))

  try {
    const sql = useCommerceDb()
    const updated = await sql.begin(async (tx) => {
      let count = 0
      for (const item of items) {
        const [current] = await tx`
          SELECT id::text AS id, updated_at::text AS revision,
            price_toman::text AS price_toman, sale_price_toman::text AS sale_price_toman,
            stock_on_hand, stock_reserved
          FROM commerce_product_variants WHERE id = ${item.id}::uuid FOR UPDATE
        `
        if (!current) throw createError({ statusCode: 404, statusMessage: 'SKU not found; reload the list' })
        if (current.revision !== item.revision) {
          throw createError({ statusCode: 409, statusMessage: 'SKU changed since loading; reload before saving' })
        }
        const price = item.price_toman ?? String(current.price_toman)
        const sale = item.sale_price_toman === undefined
          ? (current.sale_price_toman === null ? null : String(current.sale_price_toman))
          : item.sale_price_toman
        const quantity = item.stock_on_hand ?? Number(current.stock_on_hand)
        if (quantity < Number(current.stock_reserved)) {
          throw createError({ statusCode: 409, statusMessage: 'Stock cannot be below reserved quantity' })
        }
        if (sale !== null && BigInt(sale) > BigInt(price)) {
          return invalid('Discounted price cannot exceed regular price')
        }
        await tx`
          UPDATE commerce_product_variants
          SET price_toman = ${price}::bigint,
            sale_price_toman = ${sale}::bigint,
            stock_on_hand = ${quantity}, updated_at = now()
          WHERE id = ${item.id}::uuid
        `
        count += 1
      }
      return count
    })
    return { data: { updated } }
  } catch (error) {
    dbError(error)
  }
})
