-- Forward-only anonymous commerce cart. Apply after 001 foundation and 003 media.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_cart_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_commerce_cart_sessions_expiry ON commerce_cart_sessions(expires_at);
CREATE TABLE IF NOT EXISTS commerce_cart_items (
 cart_id uuid NOT NULL REFERENCES commerce_cart_sessions(id) ON DELETE CASCADE,
 variant_id uuid NOT NULL REFERENCES commerce_product_variants(id) ON DELETE RESTRICT,
 quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (cart_id, variant_id)
);
CREATE INDEX IF NOT EXISTS idx_commerce_cart_items_variant ON commerce_cart_items(variant_id);
COMMIT;
