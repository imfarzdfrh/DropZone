import { createError, defineEventHandler, readBody, setHeader } from 'h3'
import { adminRequestIpHash, createAdminSession, requireAdminOrigin, setAdminSessionCookie, verifyAdminPassword } from '../../../../utils/admin-guard'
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

  const result = await sql.begin(async tx => {
    // All workers serialize by peer, then email. Failure rows must commit before 401.
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${ipHash}, 9204))`
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 9205))`
    const [limits] = await tx`
      SELECT
        (SELECT count(*)::integer FROM commerce_admin_login_attempts
         WHERE email = ${email} AND created_at > clock_timestamp() - interval '15 minutes') AS email_failures,
        (SELECT count(*)::integer FROM commerce_admin_login_attempts
         WHERE ip_hash = ${ipHash} AND created_at > clock_timestamp() - interval '15 minutes') AS ip_failures
    `
    if (Number(limits?.email_failures) >= 10 || Number(limits?.ip_failures) >= 25)
      throw createError({ statusCode: 429, statusMessage: 'Too many attempts; try again later' })
    const [admin] = await tx`
      SELECT id::text AS id, name, email, password_hash
      FROM commerce_admins
      WHERE email = ${email} AND is_active = true
      FOR UPDATE
    `
    const dummyHash = 'scrypt$16384$8$1$0123456789abcdef0123456789abcdef0123456789abcdef$' + '0'.repeat(128)
    const valid = await verifyAdminPassword(password, String(admin?.password_hash || dummyHash))
    if (!admin || !valid) {
      await tx`INSERT INTO commerce_admin_login_attempts (email, ip_hash, created_at) VALUES (${email}, ${ipHash}, clock_timestamp())`
      return { rejected: true as const }
    }
    const token = await createAdminSession(event, tx, String(admin.id))
    return { rejected: false as const, token, data: { id: String(admin.id), email: String(admin.email), name: String(admin.name) } }
  })
  if (result.rejected) throw createError({ statusCode: 401, statusMessage: 'Invalid credentials' })
  setAdminSessionCookie(event, result.token)
  return { data: result.data }
})
