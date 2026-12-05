import { createError,defineEventHandler,getRouterParam,setHeader,readBody } from 'h3'
import { requireAdmin,requireAdminOrigin } from '../../../../../utils/admin-guard'
import { requireOrderSandbox } from '../../../../../utils/sandbox-order'
import { operationalOrderId } from '../../../../../utils/operational-order'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { generateSyntheticBatch,batchInput } from '../../../../../utils/digital-license-rehearsal'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireOrderSandbox(event)
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=operationalOrderId(getRouterParam(event,'id'))
  const input=batchInput(await readBody(event))
  if(input.variantId!==id)throw createError({statusCode:400,statusMessage:'Variant mismatch'})
  return {data:await useCommerceDb().begin(async tx=>{
    
    return generateSyntheticBatch(tx,admin.id,input)
  })}
})
