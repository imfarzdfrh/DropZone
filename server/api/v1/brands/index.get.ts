import { defineEventHandler, createError } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'

export default defineEventHandler(async () => {
  try {
    const sql = useCommerceDb()
    const items = await sql`
      SELECT slug, name, logo_url
      FROM commerce_brands
      WHERE is_active = true
      ORDER BY name
    `
    return { data: items }
  } catch (error) {
    console.error('[commerce] brand listing failed', error)
    throw createError({ statusCode: 503, statusMessage: 'Catalog temporarily unavailable' })
  }
})
