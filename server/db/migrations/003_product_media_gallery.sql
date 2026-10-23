-- Forward-only: existing products keep their current single image. Apply after 001 and 002.
BEGIN;
ALTER TABLE commerce_products
  ADD COLUMN IF NOT EXISTS image_urls jsonb NOT NULL DEFAULT '[]'::jsonb;
UPDATE commerce_products
SET image_urls = jsonb_build_array(image_url)
WHERE jsonb_array_length(image_urls) = 0 AND image_url IS NOT NULL AND image_url <> '';
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'commerce_products'::regclass
    AND conname = 'commerce_products_image_urls_check'
  ) THEN
    ALTER TABLE commerce_products
      ADD CONSTRAINT commerce_products_image_urls_check
      CHECK (jsonb_typeof(image_urls) = 'array'
        AND jsonb_array_length(image_urls) <= 6);
  END IF;
END $$;
COMMIT;
