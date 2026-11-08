import { defineEventHandler, getRouterParam, setHeader } from 'h3'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { requireAuthEnabled, requireCustomer, requireCustomerOrigin } from '../../../../../utils/customer-auth'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { cancelOperationalDraft, operationalOrderId } from '../../../../../utils/operational-order'

export default defineEventHandler(async event => {
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAuthEnabled()
  requireCustomerOrigin(event)
  const id = operationalOrderId(getRouterParam(event,'id'))
  const sql = useCommerceDb()
  const customer = await requireCustomer(event,sql)
  const data = await sql.begin(tx=>cancelOperationalDraft(tx,customer.id,id))
  return { data, sandbox_harness:true as const,payment_verified:false as const }
})
