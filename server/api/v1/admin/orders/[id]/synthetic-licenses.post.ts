import { defineEventHandler,getRouterParam,setHeader,readBody } from 'h3'
import { requireAdmin,requireAdminOrigin } from '../../../../../utils/admin-guard'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { allocateSyntheticLicenses,allocationInput } from '../../../../../utils/digital-license-rehearsal'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  const key=allocationInput(await readBody(event))
  return {data:await useCommerceDb().begin(async tx=>{
    
    return allocateSyntheticLicenses(tx,admin.id,id,key)
  })}
})
