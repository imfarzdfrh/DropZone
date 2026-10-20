import { readBody, createError } from 'h3';
import { requireAdmin, assertSameOrigin } from '../../../utils/admin-session';
import { getDatabase } from '../../../utils/database';
import { parseProductInput, postgresError, recordToProduct, type ProductRecord } from '../../../utils/product-records';
export default defineEventHandler(async (event) => {
 requireAdmin(event);
 assertSameOrigin(event);
 const p=parseProductInput(await readBody(event));
 try {
   const result=await getDatabase().query<ProductRecord>(
     'INSERT INTO store_products (slug,sku,name_en,name_fa,summary_en,summary_fa,description_en,description_fa,category,subcategory,kind,image_url,currency,price_minor,stock,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *',
     [p.slug,p.sku,p.nameEn,p.nameFa,p.summaryEn,p.summaryFa,p.descriptionEn,p.descriptionFa,p.category,p.subcategory,p.kind,p.imageUrl,p.currency,p.priceMinor,p.stock,p.status],
   );
   const row=result.rows[0];
   if (!row) throw createError({ statusCode: 500, statusMessage: 'Insert returned no row' });
   return {...recordToProduct(row),status:row.status};
 } catch (error) { return postgresError(error); }
});
