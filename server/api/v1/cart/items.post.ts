import { createError, defineEventHandler, readBody } from 'h3'
import {
  CART_MAX_LINES, CART_MAX_QUANTITY, cartDb, cartQuantity, cartSession, cartSnapshot,
  noStore, requireCartOrigin, validCartVariantId,
} from '../../../utils/commerce-cart'

export default defineEventHandler(async (event) => {
  noStore(event)
  requireCartOrigin(event)
  const body = await readBody(event)
  const id = validCartVariantId(body?.variant_id)
  const amount = cartQuantity(body?.quantity)
  const sql = cartDb()
  return sql.begin(async (tx) => {
    const session = await cartSession(event, tx, true)
    if (!session) throw createError({ statusCode: 503, statusMessage: 'Cart could not be created' })
    await tx`SELECT id FROM commerce_cart_sessions WHERE id = ${session}::uuid FOR UPDATE`
    const [variant] = await tx`
      SELECT (v.stock_on_hand - v.stock_reserved)::integer AS available_units
      FROM commerce_product_variants v
      JOIN commerce_products p ON p.id = v.product_id
      JOIN commerce_categories c ON c.id = p.category_id
      WHERE v.id = ${id}::uuid AND v.is_active = true
        AND p.status = 'active' AND c.is_active = true
        AND v.price_toman > 0 AND COALESCE(v.sale_price_toman, v.price_toman) > 0
      FOR UPDATE OF v
    `
    if (!variant) throw createError({ statusCode: 404, statusMessage: 'Product variant unavailable' })
    const [existing] = await tx`
      SELECT quantity FROM commerce_cart_items
      WHERE cart_id = ${session}::uuid AND variant_id = ${id}::uuid
    `
    const quantity = Number(existing?.quantity || 0) + amount
    if (quantity > CART_MAX_QUANTITY || quantity > Number(variant.available_units)) {
      throw createError({ statusCode: 409, statusMessage: 'Requested quantity exceeds available stock or cart limit' })
    }
    if (!existing) {
      const [total] = await tx`
        SELECT COUNT(*)::integer AS count FROM commerce_cart_items WHERE cart_id = ${session}::uuid
      `
      if (Number(total?.count) >= CART_MAX_LINES) {
        throw createError({ statusCode: 409, statusMessage: 'Cart has too many different products' })
      }
    }
    await tx`
      INSERT INTO commerce_cart_items (cart_id, variant_id, quantity)
      VALUES (${session}::uuid, ${id}::uuid, ${quantity})
      ON CONFLICT (cart_id, variant_id) DO UPDATE
        SET quantity = EXCLUDED.quantity, updated_at = now()
    `
    return cartSnapshot(tx, session)
  })
})
