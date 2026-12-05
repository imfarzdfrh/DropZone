-- Stage 9: verified physical package measurements per SKU.
-- No external carrier or payment capability is activated by this migration.
-- Forward-only; apply after verified backup. Depends only on 001 and 002.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_variant_shipping_profiles (
  variant_id uuid PRIMARY KEY REFERENCES commerce_product_variants(id) ON DELETE RESTRICT,
  weight_grams integer NOT NULL CHECK (weight_grams BETWEEN 1 AND 100000),
  length_mm integer NOT NULL CHECK (length_mm BETWEEN 10 AND 3000),
  width_mm integer NOT NULL CHECK (width_mm BETWEEN 10 AND 3000),
  height_mm integer NOT NULL CHECK (height_mm BETWEEN 10 AND 3000),
  fragile boolean NOT NULL DEFAULT false,
  verification_reference text NOT NULL CHECK (char_length(verification_reference) BETWEEN 5 AND 200),
  verified_by_admin uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  verified_at timestamptz NOT NULL DEFAULT now(),
  revision integer NOT NULL DEFAULT 1 CHECK (revision BETWEEN 1 AND 2147483647),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Retain a permanent history of each revision. History is append-only for
-- the application role. It is not a carrier certification.
CREATE TABLE IF NOT EXISTS commerce_variant_shipping_profile_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  variant_id uuid NOT NULL REFERENCES commerce_product_variants(id) ON DELETE RESTRICT,
  revision integer NOT NULL CHECK (revision >= 1),
  weight_grams integer NOT NULL,
  length_mm integer NOT NULL,
  width_mm integer NOT NULL,
  height_mm integer NOT NULL,
  fragile boolean NOT NULL,
  verification_reference text NOT NULL,
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (variant_id, revision)
);
CREATE OR REPLACE FUNCTION reject_variant_shipping_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Shipping profile audit events are immutable';
END;
$$;
DROP TRIGGER IF EXISTS variant_shipping_profile_history_immutable ON commerce_variant_shipping_profile_events;
CREATE TRIGGER variant_shipping_profile_history_immutable
BEFORE UPDATE OR DELETE ON commerce_variant_shipping_profile_events
FOR EACH ROW EXECUTE FUNCTION reject_variant_shipping_event_mutation();
COMMIT;
