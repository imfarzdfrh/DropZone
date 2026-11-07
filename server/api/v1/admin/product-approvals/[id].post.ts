import { createError, defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../utils/admin-guard'
import { boolean, dbError, objectBody, requiredText, uuid } from '../../../../utils/admin-validation'
import { catalogApprovalSnapshot, latestCatalogApproval } from '../../../../utils/catalog-approval'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event)
  const admin = await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const id = uuid(getRouterParam(event, 'id'), 'product id')
  const body = objectBody(await readBody(event))
  const action = body.action
  if (action !== 'approve' && action !== 'revoke') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid review action' })
  }
  if (Object.keys(body).some(key => ![
    'action', 'fingerprint', 'supplier_name', 'supplier_reference',
    'review_note', 'image_rights_confirmed', 'price_stock_confirmed',
    'specifications_confirmed', 'fulfillment_confirmed',
  ].includes(key))) {
    throw createError({ statusCode: 400, statusMessage: 'Unknown review fields' })
  }
  if (typeof body.fingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(body.fingerprint)) {
    throw createError({ statusCode: 400, statusMessage: 'Expected current review fingerprint' })
  }
  const note = requiredText(body.review_note, 'review_note', 1500)
  if (note.length < 10) throw createError({ statusCode: 400, statusMessage: 'Review note too short' })
  const supplier = action === 'approve' ? requiredText(body.supplier_name, 'supplier_name', 200) : null
  const reference = action === 'approve' ? requiredText(body.supplier_reference, 'supplier_reference', 300) : null
  const checks = action === 'approve' ? {
    image: boolean(body.image_rights_confirmed, 'image_rights_confirmed'),
    price: boolean(body.price_stock_confirmed, 'price_stock_confirmed'),
    spec: boolean(body.specifications_confirmed, 'specifications_confirmed'),
    fulfil: boolean(body.fulfillment_confirmed, 'fulfillment_confirmed'),
  } : { image: false, price: false, spec: false, fulfil: false }
  if (action === 'approve' && !Object.values(checks).every(Boolean)) {
    throw createError({ statusCode: 400, statusMessage: 'All four independent checks must be confirmed' })
  }

  try {
    const sql = useCommerceDb()
    const data = await sql.begin(async tx => {
      // Serializes competing approvals/revocations for the same product.
      const [locked] = await tx`
        SELECT id FROM commerce_products WHERE id = ${id}::uuid FOR UPDATE
      `
      if (!locked) throw createError({ statusCode: 404, statusMessage: 'Product not found' })
      const snapshot = await catalogApprovalSnapshot(tx, id)
      if (snapshot.fingerprint !== body.fingerprint) {
        throw createError({ statusCode: 409, statusMessage: 'Product changed; reload before reviewing' })
      }
      if (action === 'approve' && !snapshot.ready_for_review) {
        throw createError({ statusCode: 409, statusMessage: 'Product has incomplete media, specs, price, stock or publication status' })
      }
      const current = await latestCatalogApproval(tx, id, snapshot.fingerprint)
      if (action === 'approve' && current.status === 'approved') {
        throw createError({ statusCode: 409, statusMessage: 'Product is already approved at this revision' })
      }
      if (action === 'revoke' && current.status !== 'approved' && current.status !== 'stale') {
        throw createError({ statusCode: 409, statusMessage: 'There is no active approval to revoke' })
      }
      await tx`
        INSERT INTO commerce_product_approval_events (
          product_id, admin_id, action, fingerprint,
          supplier_name, supplier_reference, review_note,
          image_rights_confirmed, price_stock_confirmed,
          specifications_confirmed, fulfillment_confirmed
        ) VALUES (
          ${id}::uuid, ${admin.id}::uuid,
          ${action === 'approve' ? 'approved' : 'revoked'},
          ${snapshot.fingerprint}, ${supplier}, ${reference}, ${note},
          ${checks.image}, ${checks.price}, ${checks.spec}, ${checks.fulfil}
        )
      `
      return {
        status: action === 'approve' ? 'approved' : 'revoked',
        fingerprint: snapshot.fingerprint,
        public_checkout_enabled: false,
      }
    })
    return { data }
  } catch (error) {
    dbError(error)
  }
})
