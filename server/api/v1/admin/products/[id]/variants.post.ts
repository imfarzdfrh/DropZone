import { createError, defineEventHandler, getRouterParam, readBody, setResponseStatus } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../../utils/admin-guard'
import { dbError, uuid, variantPayload } from '../../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await requireAdmin(event)
  const id = uuid(getRouterParam(event, 'id'), 'id')
  const variant = variantPayload(await readBody(event))
  try {
    const sql = useCommerceDb()
    const [product] = await sql`SELECT id FROM commerce_products WHERE id = ${id}::uuid LIMIT 1`
    if (!product) throw createError({ statusCode: 404, statusMessage: 'Product not found' })
    const [created] = await sql`
      INSERT INTO commerce_product_variants
        (product_id, sku, title, options, price_toman, sale_price_toman, stock_on_hand, is_active)
      VALUES (${id}::uuid, ${variant.sku}, ${variant.title},
        ${JSON.stringify(variant.options)}::jsonb, ${variant.price_toman}::bigint,
        ${variant.sale_price_toman}::bigint, ${variant.stock_on_hand}, ${variant.is_active})
      RETURNING id::text AS id
    `
    setResponseStatus(event, 201)
    return { data: created }
  } catch (error) {
    dbError(error)
  }
})
