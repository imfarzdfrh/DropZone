import { defineEventHandler,getRouterParam,setHeader } from 'h3'
import { requireAdmin } from '../../../../../utils/admin-guard'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { returnRehearsalState } from '../../../../../utils/return-rehearsal'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  
  const data=await useCommerceDb().begin(async tx=>{
    await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`
    return returnRehearsalState(tx,id,null)
  })
  return {data,sandbox_harness:true as const}
})
