import { defineEventHandler, readBody, setResponseStatus } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../utils/admin-guard'
import { dbError, objectBody, optionalText, requiredText, slug } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  await requireAdmin(event)
  const body = objectBody(await readBody(event))
  const categorySlug = slug(body.slug, 'slug')
  const nameFa = requiredText(body.name_fa, 'name_fa', 150)
  const nameEn = optionalText(body.name_en, 'name_en', 150)
  try {
    const sql = useCommerceDb()
    const [created] = await sql`
      INSERT INTO commerce_categories (slug, name_fa, name_en)
      VALUES (${categorySlug}, ${nameFa}, ${nameEn}) RETURNING id::text AS id
    `
    setResponseStatus(event, 201)
    return { data: created }
  } catch (error) { dbError(error) }
})
