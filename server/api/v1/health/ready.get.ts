import { defineEventHandler, createError } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'

export default defineEventHandler(async () => {
  try {
    const sql = useCommerceDb()
    await sql`SELECT 1`
    return { status: 'ok', service: 'dropzone-commerce', database: 'ready' }
  } catch (error) {
    console.error('[commerce] readiness check failed', error)
    throw createError({
      statusCode: 503,
      statusMessage: 'Commerce service unavailable',
    })
  }
})
