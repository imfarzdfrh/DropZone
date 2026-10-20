import { getDatabase } from '../../utils/database';
import { recordToProduct, type ProductRecord } from '../../utils/product-records';
export default defineEventHandler(async () => {
 const result=await getDatabase().query<ProductRecord>(
   "SELECT * FROM store_products WHERE status = 'published' ORDER BY id DESC LIMIT 100"
 );
 return result.rows.map(recordToProduct);
});
