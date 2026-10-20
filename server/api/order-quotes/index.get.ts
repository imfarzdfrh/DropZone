import type { QueryResultRow } from 'pg';
import { getDatabase } from '../../utils/database';
import { requireCustomer } from '../../utils/customer-auth';

interface QuoteRecord extends QueryResultRow {
 id:string; currency:string; subtotal_minor:string; created_at:Date; expires_at:Date; status:'quote'; lines:unknown;
}
export default defineEventHandler(async(event)=>{
 const customer=await requireCustomer(event);
 const sql=
    "SELECT q.id,q.currency,q.subtotal_minor,q.created_at,q.expires_at,q.status, "+
    "COALESCE(json_agg(json_build_object("+
    "'productId',l.product_id,'nameEn',l.name_en,'nameFa',l.name_fa,"+
    "'quantity',l.quantity,'unitMinor',l.unit_minor"+
    ") ORDER BY l.product_id) FILTER (WHERE l.product_id IS NOT NULL),'[]'::json) AS lines "+
    "FROM store_order_quotes q LEFT JOIN store_order_quote_lines l ON q.id=l.quote_id "+
    "WHERE q.customer_id=$1 GROUP BY q.id ORDER BY q.created_at DESC LIMIT 50";
 const result=await getDatabase().query<QuoteRecord>(sql,[customer.id]);
 return result.rows.map(row=>({...row,subtotal_minor:String(row.subtotal_minor)}));
});
