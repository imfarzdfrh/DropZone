import { createError,defineEventHandler,setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { paymentReconciliationReport } from '../../../../utils/payment-reconciliation'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  await requireAdmin(event)
  try {
    const data=await useCommerceDb().begin(async tx=>{
      await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
      return paymentReconciliationReport(tx)
    })
    return {data,amountUnit:'toman' as const}
  } catch {
    // No raw SQL, credentials or customer information in response or logs.
    throw createError({statusCode:503,statusMessage:'Simulation reconciliation report unavailable'})
  }
})
