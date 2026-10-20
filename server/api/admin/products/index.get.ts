import { requireAdmin } from '../../../utils/admin-session';
import { getDatabase } from '../../../utils/database';
import { recordToProduct, type ProductRecord } from '../../../utils/product-records';
export default defineEventHandler(async (event) => {
 requireAdmin(event);
 const result=await getDatabase().query<ProductRecord>('SELECT * FROM store_products ORDER BY updated_at DESC, id DESC LIMIT 300');
 return result.rows.map((record) => ({ ...recordToProduct(record), sku:record.sku, status:record.status, priceMinor:Number(record.price_minor) }));
});
