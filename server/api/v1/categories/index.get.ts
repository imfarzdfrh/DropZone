import { defineEventHandler, createError } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'

export default defineEventHandler(async () => {
  try {
    const sql = useCommerceDb()
    const items = await sql`
      SELECT slug, name_fa, name_en, image_url
      FROM commerce_categories
      WHERE is_active = true
      ORDER BY sort_order, name_fa
    `
    return { data: items }
  } catch (error) {
    console.error('[commerce] category listing failed', error)
    throw createError({ statusCode: 503, statusMessage: 'Catalog temporarily unavailable' })
  }
})
