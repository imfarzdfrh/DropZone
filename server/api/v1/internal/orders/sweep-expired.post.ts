import { createHash, timingSafeEqual } from 'node:crypto'
import { createError, defineEventHandler, getHeader, setHeader } from 'h3'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { sweepExpiredOperationalDrafts } from '../../../../utils/operational-order'

/** Headless scheduler entry point, disabled by default in every environment.
 * Requires independently configured 32+ character secret; no admin browser
 * cookie or customer request can invoke this. Safe to retry.
 */
export default defineEventHandler(async event => {
  setHeader(event,'Cache-Control','private, no-store')
  if (process.env.DROPZONE_INTERNAL_SWEEPER_ENABLED !== 'true')
    throw createError({ statusCode:404,statusMessage:'Route unavailable' })
  const secret=process.env.DROPZONE_INTERNAL_SWEEPER_SECRET || ''
  const auth=getHeader(event,'authorization') || ''
  const candidate=auth.startsWith('Bearer ') ? auth.slice(7) : ''
  if (!/^[\x21-\x7e]{32,512}$/.test(secret) || !/^[\x21-\x7e]{32,512}$/.test(candidate))
    throw createError({ statusCode:403,statusMessage:'Unauthorized scheduler' })
  const expected=createHash('sha256').update(secret).digest()
  const supplied=createHash('sha256').update(candidate).digest()
  if (!timingSafeEqual(expected,supplied))
    throw createError({ statusCode:403,statusMessage:'Unauthorized scheduler' })
  const data=await sweepExpiredOperationalDrafts(useCommerceDb(),50)
  return { data,payment_enabled:false as const }
})
