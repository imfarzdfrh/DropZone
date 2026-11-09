import { createError, defineEventHandler, getRouterParam, readBody, setHeader } from 'h3'
import { requireAdmin, requireAdminOrigin } from '../../../../../utils/admin-guard'
import { uuid, dbError, objectBody, boolean } from '../../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../../utils/commerce-db'
import { packageDimension, packageReference, shippingPackageFlag } from '../../../../../utils/shipping-packages'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  shippingPackageFlag()
  requireAdminOrigin(event)
  const admin=await requireAdmin(event)
  const id=uuid(getRouterParam(event,'id'),'product ID')
  const body=objectBody(await readBody(event))
  const fields=['variant_id','weight_grams','length_mm','width_mm','height_mm',
    'fragile','verification_reference','expected_revision']
  if(Object.keys(body).some(key=>!fields.includes(key)))
    throw createError({statusCode:400,statusMessage:'Unknown shipping profile field'})
  const variantId=uuid(body.variant_id,'variant ID')
  const weight=packageDimension(body.weight_grams,'weight_grams',100000)
  const length=packageDimension(body.length_mm,'length_mm',3000)
  const width=packageDimension(body.width_mm,'width_mm',3000)
  const height=packageDimension(body.height_mm,'height_mm',3000)
  if(length<10||width<10||height<10)
    throw createError({statusCode:400,statusMessage:'Package measurements must be at least 10 mm'})
  const fragile=boolean(body.fragile,'fragile')
  const reference=packageReference(body.verification_reference)
  const revision=body.expected_revision
  if(revision!==null&&(!Number.isSafeInteger(revision)||Number(revision)<1||Number(revision)>2147483646))
    throw createError({statusCode:400,statusMessage:'Invalid expected revision'})
  try{
    const sql=useCommerceDb()
    const profile=await sql.begin(async tx=>{
      // Lock variant to make updates serialized and detect stale admin forms.
      const [variant]=await tx`
        SELECT v.id FROM commerce_product_variants v
        JOIN commerce_products p ON p.id=v.product_id
        WHERE v.id=${variantId}::uuid AND p.id=${id}::uuid AND p.kind='physical'
        FOR UPDATE OF v
      `
      if(!variant)throw createError({statusCode:404,statusMessage:'Physical SKU not found'})
      const [old]=await tx`
        SELECT revision FROM commerce_variant_shipping_profiles
        WHERE variant_id=${variantId}::uuid
      `
      if((old?.revision??null)!==revision)
        throw createError({statusCode:409,statusMessage:'Package data changed; reload before saving'})
      const next=old?Number(old.revision)+1:1
      await tx`
        INSERT INTO commerce_variant_shipping_profiles (
          variant_id,weight_grams,length_mm,width_mm,height_mm,fragile,
          verification_reference,verified_by_admin,revision
        ) VALUES (${variantId}::uuid,${weight},${length},${width},${height},
          ${fragile},${reference},${admin.id}::uuid,${next})
        ON CONFLICT (variant_id) DO UPDATE SET
          weight_grams=EXCLUDED.weight_grams,length_mm=EXCLUDED.length_mm,
          width_mm=EXCLUDED.width_mm,height_mm=EXCLUDED.height_mm,
          fragile=EXCLUDED.fragile,verification_reference=EXCLUDED.verification_reference,
          verified_by_admin=EXCLUDED.verified_by_admin,
          verified_at=now(),updated_at=now(),revision=EXCLUDED.revision
      `
      await tx`
        INSERT INTO commerce_variant_shipping_profile_events (
          variant_id,revision,weight_grams,length_mm,width_mm,height_mm,
          fragile,verification_reference,admin_id
        ) VALUES (${variantId}::uuid,${next},${weight},${length},${width},
          ${height},${fragile},${reference},${admin.id}::uuid)
      `
      return {variant_id:variantId,revision:next}
    })
    return {data:profile,payment_enabled:false as const}
  }catch(error){dbError(error)}
})
