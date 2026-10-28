import { createError, defineEventHandler, readBody } from 'h3'
import { useCommerceDb } from '../../../utils/commerce-db'
import {
  authNoStore, requireAuthEnabled, requireCustomer, requireCustomerOrigin,
} from '../../../utils/customer-auth'

// Email changes require separate ownership verification; this endpoint cannot change credentials.
export default defineEventHandler(async (event) => {
  authNoStore(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const sql = useCommerceDb()
  const owner = await requireCustomer(event, sql)
  const body: unknown = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).sort().join(',') !== 'bio,full_name,phone') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid profile fields' })
  }
  const fields = body as Record<string, unknown>
  if (typeof fields.full_name !== 'string' || typeof fields.phone !== 'string' ||
      typeof fields.bio !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid profile fields' })
  }
  const name = fields.full_name.trim().replace(/ +/g, ' ')
  const phone = fields.phone.trim()
  const bio = fields.bio.trim()
  if (name.length < 2 || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name) ||
      (phone !== '' && !/^\+?[0-9]{7,15}$/.test(phone)) ||
      bio.length > 240 || /[\u0000-\u0009\u000b-\u001f\u007f]/.test(bio)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid profile details' })
  }
  try {
    const [saved] = await sql`
      UPDATE commerce_customers
      SET full_name = ${name}, phone = ${phone || null}, bio = ${bio || null}
      WHERE id = ${owner.id}::uuid
      RETURNING id::text AS id, email, full_name, phone, bio, created_at
    `
    if (!saved) throw createError({ statusCode: 401, statusMessage: 'Customer sign-in required' })
    return { data: {
      id: String(saved.id), email: String(saved.email),
      full_name: String(saved.full_name || ''), phone: String(saved.phone || ''),
      bio: String(saved.bio || ''),
      created_at: saved.created_at instanceof Date ? saved.created_at.toISOString() : String(saved.created_at),
      email_verified: owner.email_verified,
    } }
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
      throw createError({ statusCode: 409, statusMessage: 'Profile details conflict with an existing account' })
    }
    throw error
  }
})
