import { defineEventHandler,getRouterParam,setHeader,readBody } from 'h3'
import { requireAdmin,requireAdminOrigin } from '../../../../../utils/admin-guard'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { decideReturnRehearsal,returnDecisionInput } from '../../../../../utils/return-rehearsal'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  const input=returnDecisionInput(await readBody(event))
  const data=await useCommerceDb().begin(async tx=>{
    
    return decideReturnRehearsal(tx,admin.id,id,input)
  })
  return {data,sandbox_harness:true as const}
})
