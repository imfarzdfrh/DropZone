import { createError, readBody } from 'h3';
import type { QueryResultRow } from 'pg';
import { getDatabase } from '../../utils/database';
import { requireCustomer, assertSameOrigin, randomUUID } from '../../utils/customer-auth';

interface CatalogRow extends QueryResultRow {
 id:string; name_en:string; name_fa:string; price_minor:string; currency:string; stock:number; status:string;
}
interface QuoteRow extends QueryResultRow {id:string;currency:string;subtotal_minor:string;created_at:Date;expires_at:Date}
interface RequestItem { productId:number; quantity:number }
function parseQuote(body:unknown) {
 if (!body || typeof body!=='object' || Array.isArray(body))
   throw createError({statusCode:400,statusMessage:'Invalid quote'});
 const b=body as Record<string,unknown>;
 if (typeof b.requestId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.requestId))
   throw createError({statusCode:400,statusMessage:'requestId must be a UUID'});
 if (!Array.isArray(b.items) || b.items.length<1 || b.items.length>20)
   throw createError({statusCode:400,statusMessage:'Select 1-20 different products'});
 const items=b.items as RequestItem[];
 const used=new Set<number>();
 for(const item of items) {
   if (!item || !Number.isSafeInteger(item.productId) || item.productId<=0 ||
       !Number.isSafeInteger(item.quantity) || item.quantity<1 || item.quantity>10 ||
       used.has(item.productId))
     throw createError({statusCode:400,statusMessage:'Invalid product IDs or quantities'});
   used.add(item.productId);
 }
 return {requestId:b.requestId,items};
}
export default defineEventHandler(async(event)=>{
 assertSameOrigin(event);
 const customer=await requireCustomer(event);
 const {requestId,items}=parseQuote(await readBody(event));
 const client=await getDatabase().connect();
 try {
   await client.query('BEGIN');
   const existing=await client.query<QuoteRow>(
     'SELECT id,currency,subtotal_minor,created_at,expires_at FROM store_order_quotes WHERE customer_id=$1 AND idempotency_key=$2',
     [customer.id,requestId]);
   if (existing.rows[0]) { await client.query('COMMIT'); return {...existing.rows[0],reused:true,paymentEnabled:false}; }
   const ids=items.map(item=>item.productId);
   const found=await client.query<CatalogRow>(
     "SELECT id,name_en,name_fa,price_minor,currency,stock,status FROM store_products WHERE id = ANY($1::bigint[]) AND status='published'",
     [ids]);
   const byId=new Map(found.rows.map(item=>[Number(item.id),item]));
   if (byId.size!==items.length)
     throw createError({statusCode:409,statusMessage:'One or more products are no longer available'});
   const currencies=new Set(found.rows.map(item=>item.currency));
   if(currencies.size!==1) throw createError({statusCode:409,statusMessage:'Mixed currencies are not supported'});
   let total=0n;
   for(const item of items) {
     const record=byId.get(item.productId)!;
     if (record.stock<item.quantity) throw createError({statusCode:409,statusMessage:'Insufficient stock for '+record.name_en});
     const unit=BigInt(record.price_minor);
     if(unit<=0n) throw createError({statusCode:409,statusMessage:'Product price not available'});
     total+=unit*BigInt(item.quantity);
   }
   if(total>9000000000000n) throw createError({statusCode:409,statusMessage:'Quote amount too large'});
   const quoteId=randomUUID();
   const created=await client.query<QuoteRow>(
     "INSERT INTO store_order_quotes(id,customer_id,idempotency_key,currency,subtotal_minor,status) VALUES($1,$2,$3,$4,$5,'quote') ON CONFLICT(customer_id,idempotency_key) DO NOTHING RETURNING id,currency,subtotal_minor,created_at,expires_at",
     [quoteId,customer.id,requestId,found.rows[0]!.currency,total.toString()]);
   if(!created.rows[0]) {
     const prior=await client.query<QuoteRow>(
       'SELECT id,currency,subtotal_minor,created_at,expires_at FROM store_order_quotes WHERE customer_id=$1 AND idempotency_key=$2',
       [customer.id,requestId]);
     await client.query('COMMIT');
     return {...prior.rows[0],reused:true,paymentEnabled:false};
   }
   for(const item of items) {
     const product=byId.get(item.productId)!;
     await client.query(
       'INSERT INTO store_order_quote_lines(quote_id,product_id,name_en,name_fa,quantity,unit_minor) VALUES($1,$2,$3,$4,$5,$6)',
       [quoteId,item.productId,product.name_en,product.name_fa,item.quantity,product.price_minor]);
   }
   await client.query('COMMIT');
   return {...created.rows[0],reused:false,paymentEnabled:false};
 } catch(error) {
   await client.query('ROLLBACK').catch(()=>{});
   throw error;
 } finally {client.release();}
});
