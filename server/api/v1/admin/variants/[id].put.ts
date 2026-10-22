import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../utils/admin-guard'
import { dbError, uuid, variantPayload } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await requireAdmin(event)
  const id = uuid(getRouterParam(event, 'id'), 'id')
  const variant = variantPayload(await readBody(event))
  try {
    const sql = useCommerceDb()
    const updated = await sql`
      UPDATE commerce_product_variants SET
        sku = ${variant.sku}, title = ${variant.title},
        options = ${JSON.stringify(variant.options)}::jsonb,
        price_toman = ${variant.price_toman}::bigint,
        sale_price_toman = ${variant.sale_price_toman}::bigint,
        stock_on_hand = ${variant.stock_on_hand},
        is_active = ${variant.is_active}, updated_at = now()
      WHERE id = ${id}::uuid AND stock_reserved <= ${variant.stock_on_hand}
      RETURNING id::text AS id
    `
    if (!updated.length) {
      const found = await sql`SELECT id FROM commerce_product_variants WHERE id = ${id}::uuid LIMIT 1`
      if (!found.length) throw createError({ statusCode: 404, statusMessage: 'Variant not found' })
      throw createError({ statusCode: 409, statusMessage: 'Stock cannot be below reserved quantity' })
    }
    return { data: { id } }
  } catch (error) {
    dbError(error)
  }
})
