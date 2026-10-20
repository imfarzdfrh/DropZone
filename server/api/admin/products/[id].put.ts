import { createError, readBody } from 'h3';
import { requireAdmin, assertSameOrigin } from '../../../utils/admin-session';
import { getDatabase } from '../../../utils/database';
import { parseProductInput, postgresError, recordToProduct, type ProductRecord } from '../../../utils/product-records';
export default defineEventHandler(async (event) => {
 requireAdmin(event);
 assertSameOrigin(event);
 const id=String(event.context.params?.id || '');
 if (!/^[1-9][0-9]{0,14}$/.test(id)) throw createError({statusCode:400,statusMessage:'Invalid ID'});
 const p=parseProductInput(await readBody(event));
 try {
   const result=await getDatabase().query<ProductRecord>(
     'UPDATE store_products SET sku=$3,name_en=$4,name_fa=$5,summary_en=$6,summary_fa=$7,description_en=$8,description_fa=$9,category=$10,subcategory=$11,kind=$12,image_url=$13,currency=$14,price_minor=$15,stock=$16,status=$17,updated_at=NOW() WHERE id=$1 AND slug=$2 RETURNING *',
     [id,p.slug,p.sku,p.nameEn,p.nameFa,p.summaryEn,p.summaryFa,p.descriptionEn,p.descriptionFa,p.category,p.subcategory,p.kind,p.imageUrl,p.currency,p.priceMinor,p.stock,p.status],
   );
   if (!result.rows[0]) throw createError({statusCode:404,statusMessage:'Product not found'});
   return {...recordToProduct(result.rows[0]),status:result.rows[0].status};
 } catch (error) { return postgresError(error); }
});
