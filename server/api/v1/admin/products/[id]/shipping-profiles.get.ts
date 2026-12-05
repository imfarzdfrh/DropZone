import { createError, defineEventHandler, getRouterParam, setHeader } from 'h3'
import { requireAdmin } from '../../../../../utils/admin-guard'
import { uuid, dbError } from '../../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { shippingPackageFlag } from '../../../../../utils/shipping-packages'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  shippingPackageFlag()
  await requireAdmin(event)
  const id=uuid(getRouterParam(event,'id'),'product ID')
  try {
    const sql=useCommerceDb()
    const [product]=await sql`
      SELECT id FROM commerce_products WHERE id=${id}::uuid AND kind='physical'
    `
    if(!product)throw createError({statusCode:404,statusMessage:'Physical product not found'})
    const rows=await sql`
      SELECT v.id::text AS variant_id,v.sku,v.title,
        p.weight_grams,p.length_mm,p.width_mm,p.height_mm,p.fragile,
        p.verification_reference,p.revision,p.verified_at::text AS verified_at
      FROM commerce_product_variants v
      LEFT JOIN commerce_variant_shipping_profiles p ON p.variant_id=v.id
      WHERE v.product_id=${id}::uuid
      ORDER BY v.created_at,v.id
    `
    return {data:rows}
  }catch(error){dbError(error)}
})
