import { createError } from 'h3'
import type postgres from 'postgres'
type Sql = postgres.Sql | postgres.TransactionSql

export function shippingPackageFlag() {
  if (process.env.DROPZONE_SHIPPING_PACKAGE_PROFILES_ENABLED !== 'true')
    throw createError({statusCode:404,statusMessage:'Shipping package profiles are disabled'})
}
export function packageDimension(input:unknown,field:string,max:number) {
  if (!Number.isSafeInteger(input) || Number(input)<1 || Number(input)>max)
    throw createError({statusCode:400,statusMessage:'Invalid '+field})
  return Number(input)
}
export function packageReference(input:unknown) {
  if(typeof input!=='string' || input.trim().length<5 || input.trim().length>200 ||
    [...input].some(char=>char.charCodeAt(0)<32))
    throw createError({statusCode:400,statusMessage:'Invalid packaging verification reference'})
  return input.trim()
}
export async function shippingPackageForVariant(sql:Sql,variantId:string){
  const [p]=await sql`
    SELECT variant_id::text AS variant_id,weight_grams,length_mm,width_mm,height_mm,
      fragile,verification_reference,revision,verified_at::text AS verified_at
    FROM commerce_variant_shipping_profiles WHERE variant_id=${variantId}::uuid
  `
  return p||null
}
