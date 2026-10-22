import { defineEventHandler, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { dbError } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'no-store')
  try {
    const sql = useCommerceDb()
    const [stats] = await sql`
      SELECT
        (SELECT COUNT(*)::integer FROM commerce_products) AS product_count,
        (SELECT COUNT(*)::integer FROM commerce_products WHERE status = 'active') AS active_count,
        (SELECT COUNT(*)::integer FROM commerce_products WHERE status = 'draft') AS draft_count,
        (SELECT COUNT(*)::integer FROM commerce_categories) AS category_count,
        (SELECT COUNT(*)::integer FROM commerce_brands) AS brand_count,
        (SELECT COUNT(*)::integer FROM commerce_orders) AS order_count,
        (SELECT COUNT(*)::integer FROM commerce_product_variants
          WHERE is_active = true AND stock_on_hand - stock_reserved <= 3) AS low_stock_count
    `
    return { data: stats }
  } catch (error) {
    dbError(error)
  }
})
