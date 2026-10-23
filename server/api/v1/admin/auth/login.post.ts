import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { adminRequestIpHash, createAdminSession, requireAdminOrigin, verifyAdminPassword } from '../../../../utils/admin-guard'
import { invalid, objectBody, requiredText } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  setHeader(event, 'Cache-Control', 'no-store')
  const body = objectBody(await readBody(event))
  const email = requiredText(body.email, 'email', 254).toLowerCase()
  const password = typeof body.password === 'string' && body.password.length >= 12 && body.password.length <= 200
    ? body.password : invalid('Invalid password')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid email' })
  }
  const sql = useCommerceDb()
  const ipHash = adminRequestIpHash(event)

  const limits = await sql`
    SELECT
      (SELECT count(*)::integer FROM commerce_admin_login_attempts
       WHERE email = ${email} AND created_at > now() - interval '15 minutes') AS email_failures,
      (SELECT count(*)::integer FROM commerce_admin_login_attempts
       WHERE ip_hash = ${ipHash} AND created_at > now() - interval '15 minutes') AS ip_failures
  `
  if (Number(limits[0]?.email_failures) >= 10 || Number(limits[0]?.ip_failures) >= 25) {
    throw createError({ statusCode: 429, statusMessage: 'Too many attempts; try again later' })
  }

  const admins = await sql`
    SELECT id::text AS id, name, email, password_hash
    FROM commerce_admins
    WHERE email = ${email} AND is_active = true
    LIMIT 1
  `
  const admin = admins[0]
  // Keep password verification work comparable for unknown and known emails.
  const dummyHash = 'scrypt$16384$8$1$0123456789abcdef0123456789abcdef0123456789abcdef$' + '0'.repeat(128)
  const valid = verifyAdminPassword(password, String(admin?.password_hash || dummyHash))
  if (!admin || !valid) {
    await sql`INSERT INTO commerce_admin_login_attempts (email, ip_hash) VALUES (${email}, ${ipHash})`
    throw createError({ statusCode: 401, statusMessage: 'Invalid credentials' })
  }

  await createAdminSession(event, String(admin.id))
  return { data: { id: String(admin.id), email: String(admin.email), name: String(admin.name) } }
})
