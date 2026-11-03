import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import {
  cartDb, cartQuantity, cartSession, cartSnapshot, noStore,
  requireCartOrigin, validCartVariantId,
} from '../../../../utils/commerce-cart'

export default defineEventHandler(async (event) => {
  noStore(event)
  requireCartOrigin(event)
  const id = validCartVariantId(getRouterParam(event, 'id'))
  const body = await readBody(event)
  const quantity = cartQuantity(body?.quantity, true)
  const sql = cartDb()
  return sql.begin(async (tx) => {
    const session = await cartSession(event, tx)
    if (!session) throw createError({ statusCode: 404, statusMessage: 'Cart item not found' })
    await tx`SELECT id FROM commerce_cart_sessions WHERE id = ${session}::uuid FOR UPDATE`
    const [existing] = await tx`
      SELECT quantity FROM commerce_cart_items
      WHERE cart_id = ${session}::uuid AND variant_id = ${id}::uuid
    `
    if (!existing) throw createError({ statusCode: 404, statusMessage: 'Cart item not found' })
    if (quantity === 0) {
      await tx`DELETE FROM commerce_cart_items WHERE cart_id = ${session}::uuid AND variant_id = ${id}::uuid`
    } else {
      const [variant] = await tx`
        SELECT (v.stock_on_hand - v.stock_reserved)::integer AS available_units,
          (v.is_active = true AND p.status = 'active' AND c.is_active = true
           AND v.price_toman > 0 AND COALESCE(v.sale_price_toman, v.price_toman) > 0) AS is_active
        FROM commerce_product_variants v
        JOIN commerce_products p ON p.id = v.product_id
        JOIN commerce_categories c ON c.id = p.category_id
        WHERE v.id = ${id}::uuid
        FOR UPDATE OF v
      `
      const currentQuantity = Number(existing.quantity)
      const isNotIncreasing = quantity <= currentQuantity
      // A cart is not a reservation: always let customers reduce or remove
      // stale lines after stock drops or a product is deactivated.
      if (!variant || (!isNotIncreasing &&
          (!variant.is_active || quantity > Number(variant.available_units)))) {
        throw createError({ statusCode: 409, statusMessage: 'Requested quantity exceeds available stock or product is unavailable' })
      }
      await tx`
        UPDATE commerce_cart_items SET quantity = ${quantity}, updated_at = now()
        WHERE cart_id = ${session}::uuid AND variant_id = ${id}::uuid
      `
    }
    return cartSnapshot(tx, session)
  })
})
