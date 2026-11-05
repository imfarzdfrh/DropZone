import { defineEventHandler, getRouterParam, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { dbError, uuid } from '../../../../utils/admin-validation'
import { catalogApprovalSnapshot, latestCatalogApproval } from '../../../../utils/catalog-approval'
import { useCommerceDb } from '../../../../utils/commerce-db'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  const id = uuid(getRouterParam(event, 'id'), 'product id')
  try {
    const sql = useCommerceDb()
    const snapshot = await catalogApprovalSnapshot(sql, id)
    const approval = await latestCatalogApproval(sql, id, snapshot.fingerprint)
    return { data: { ...snapshot, ...approval, public_checkout_enabled: false } }
  } catch (error) {
    dbError(error)
  }
})
