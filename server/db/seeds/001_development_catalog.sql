-- Development data only. Products are deliberately DRAFT, not public.
BEGIN;

INSERT INTO commerce_categories (slug, name_fa, name_en, sort_order)
VALUES
  ('monitors', 'مانیتور', 'Monitors', 10),
  ('graphics-cards', 'کارت گرافیک', 'Graphics Cards', 20),
  ('keyboards', 'کیبورد', 'Keyboards', 30),
  ('processors', 'پردازنده', 'Processors', 40),
  ('gaming-chairs', 'صندلی گیمینگ', 'Gaming Chairs', 50)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO commerce_brands (slug, name)
VALUES ('asus', 'ASUS'), ('msi', 'MSI'), ('intel', 'Intel'),
       ('amd', 'AMD'), ('nvidia', 'NVIDIA'), ('logitech', 'Logitech')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO commerce_products
  (slug, category_id, brand_id, title_fa, kind, status, specifications)
SELECT
  'example-monitor-do-not-publish', c.id, b.id,
  'مانیتور نمونه — صرفاً برای تست توسعه', 'physical', 'draft',
  '{"refreshRateHz": 180, "resolution": "1920x1080"}'::jsonb
FROM commerce_categories c
JOIN commerce_brands b ON b.slug = 'asus'
WHERE c.slug = 'monitors'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO commerce_product_variants
  (product_id, sku, title, price_toman, stock_on_hand)
SELECT id, 'DROPZONE-DEV-EXAMPLE-001', 'نمونه تست', 1000000, 3
FROM commerce_products WHERE slug = 'example-monitor-do-not-publish'
ON CONFLICT (sku) DO NOTHING;

COMMIT;
