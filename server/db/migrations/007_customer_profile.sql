-- Customer profile fields; apply only after 001, 004, 005 and 006.
-- Existing commerce_customers.phone is reused; no new identity or payment tables.
BEGIN;
ALTER TABLE commerce_customers ADD COLUMN IF NOT EXISTS bio text;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'commerce_customers_bio_length'
      AND conrelid = 'commerce_customers'::regclass
  ) THEN
    ALTER TABLE commerce_customers ADD CONSTRAINT commerce_customers_bio_length
      CHECK (bio IS NULL OR char_length(bio) <= 240);
  END IF;
END $$;
COMMIT;
