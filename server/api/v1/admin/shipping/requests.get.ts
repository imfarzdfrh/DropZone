import { defineEventHandler, getQuery, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { pageArgs } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { requireShippingQuotesEnabled } from '../../../../utils/checkout-shipping'

export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','private, no-store')
  requireShippingQuotesEnabled()
  await requireAdmin(event)
  const {page,limit,offset}=pageArgs(getQuery(event))
  const sql=useCommerceDb()
  const rows=await sql`
    SELECT r.id::text AS id,r.cart_fingerprint,r.province,r.city,
      r.subtotal_toman::text AS subtotal_toman,
      r.created_at::text AS created_at,
      c.email AS customer_email,
      q.id::text AS quote_id,q.fee_toman::text AS fee_toman,
      q.carrier_name,q.service_name,q.status AS quote_status,
      q.expires_at::text AS quote_expires_at,
      q.expires_at<=now() AS quote_expired,
      COUNT(*) OVER()::integer AS total
    FROM commerce_checkout_shipping_requests r
    JOIN commerce_customers c ON c.id=r.customer_id
    LEFT JOIN LATERAL (
      SELECT id,fee_toman,carrier_name,service_name,status,expires_at
      FROM commerce_checkout_shipping_quotes
      WHERE request_id=r.id AND status IN ('offered','accepted')
      ORDER BY version DESC LIMIT 1
    ) q ON true
    ORDER BY r.created_at DESC,r.id DESC
    LIMIT ${limit} OFFSET ${offset}
  `
  return {data:rows,pagination:{page,limit,total:Number(rows[0]?.total||0)}}
})
