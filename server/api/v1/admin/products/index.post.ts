import { createError, defineEventHandler, readBody, setResponseStatus } from 'h3';
import { requireAdmin, requireAdminOrigin } from '../../../../utils/admin-guard';
import {
  dbError,
  objectBody,
  productPayload,
  variantPayload,
} from '../../../../utils/admin-validation';
import { useCommerceDb } from '../../../../utils/commerce-db';

export default defineEventHandler(async (event) => {
  requireAdminOrigin(event);
  await requireAdmin(event);
  const body = objectBody(await readBody(event));
  const product = productPayload(body);
  const variant = variantPayload(body.variant);

  try {
    const sql = useCommerceDb();
    const productId = await sql.begin(async (tx) => {
      const [category] = await tx`
        SELECT id::text AS id FROM commerce_categories
        WHERE slug = ${product.category_slug} AND is_active = true LIMIT 1
      `;
      if (!category)
        throw createError({ statusCode: 400, statusMessage: 'Category does not exist' });
      let brandId: string | null = null;
      if (product.brand_slug) {
        const [brand] = await tx`
          SELECT id::text AS id FROM commerce_brands
          WHERE slug = ${product.brand_slug} AND is_active = true LIMIT 1
        `;
        if (!brand) throw createError({ statusCode: 400, statusMessage: 'Brand does not exist' });
        brandId = String(brand.id);
      }
      const [created] = await tx`
        INSERT INTO commerce_products
          (category_id, brand_id, slug, title_fa, title_en, description_fa, image_url,
           kind, status, specifications, image_urls)
        VALUES
          (${category.id}::uuid, ${brandId}::uuid, ${product.slug}, ${product.title_fa},
           ${product.title_en}, ${product.description_fa}, ${product.image_url},
           ${product.kind}, ${product.status}, ${tx.json(product.specifications)}, ${tx.json(product.image_urls)})
        RETURNING id::text AS id
      `;
      if (!created) {
        throw createError({ statusCode: 500, statusMessage: 'Failed to create product' });
      }
      await tx`
        INSERT INTO commerce_product_variants
          (product_id, sku, title, options, price_toman, sale_price_toman, stock_on_hand, is_active)
        VALUES (${created.id}::uuid, ${variant.sku}, ${variant.title},
          ${tx.json(variant.options)}, ${variant.price_toman}::bigint,
          ${variant.sale_price_toman}::bigint, ${variant.stock_on_hand}, ${variant.is_active})
      `;
      return String(created.id);
    });
    setResponseStatus(event, 201);
    return { data: { id: productId } };
  } catch (error) {
    dbError(error);
  }
});
