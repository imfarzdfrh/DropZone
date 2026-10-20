import { createError } from 'h3';
import { getDatabase } from '../../utils/database';
import { recordToProduct, type ProductRecord } from '../../utils/product-records';
export default defineEventHandler(async (event) => {
 const slug=String(event.context.params?.slug || '');
 if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length>120)
   throw createError({statusCode:404,statusMessage:'Product not found'});
 const result=await getDatabase().query<ProductRecord>(
   "SELECT * FROM store_products WHERE slug=$1 AND status='published' LIMIT 1",[slug]);
 if (!result.rows[0]) throw createError({statusCode:404,statusMessage:'Product not found'});
 return recordToProduct(result.rows[0]);
});
