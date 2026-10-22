import { defineEventHandler, readBody, setResponseStatus } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../utils/admin-guard'
import { dbError, objectBody, requiredText, slug } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await requireAdmin(event)
  const body = objectBody(await readBody(event))
  const brandSlug = slug(body.slug, 'slug')
  const name = requiredText(body.name, 'name', 150)
  try {
    const sql = useCommerceDb()
    const [created] = await sql`
      INSERT INTO commerce_brands (slug, name)
      VALUES (${brandSlug}, ${name}) RETURNING id::text AS id
    `
    setResponseStatus(event, 201)
    return { data: created }
  } catch (error) { dbError(error) }
})
