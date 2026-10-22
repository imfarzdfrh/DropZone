-- DROPZONE Commerce Foundation v1
-- Run once on PostgreSQL 15+; forward-only, does not touch existing Nuxt demo data.
-- All stored money amounts are INTEGER BIGINT TOMAN, not floating-point.
BEGIN;

CREATE TABLE IF NOT EXISTS commerce_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_fa text NOT NULL,
  name_en text,
  image_url text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS commerce_brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL,
  logo_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS commerce_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES commerce_categories(id),
  brand_id uuid REFERENCES commerce_brands(id),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title_fa text NOT NULL,
  title_en text,
  description_fa text,
  image_url text,
  kind text NOT NULL DEFAULT 'physical' CHECK (kind IN ('physical', 'digital')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  specifications jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(specifications) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commerce_products_category
  ON commerce_products(category_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commerce_products_brand
  ON commerce_products(brand_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS commerce_product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES commerce_products(id) ON DELETE RESTRICT,
  sku text NOT NULL UNIQUE,
  title text NOT NULL,
  options jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(options) = 'object'),
  price_toman bigint NOT NULL CHECK (price_toman >= 0),
  sale_price_toman bigint CHECK (sale_price_toman >= 0 AND sale_price_toman <= price_toman),
  stock_on_hand integer NOT NULL DEFAULT 0 CHECK (stock_on_hand >= 0),
  stock_reserved integer NOT NULL DEFAULT 0 CHECK (stock_reserved >= 0 AND stock_reserved <= stock_on_hand),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commerce_variants_product
  ON commerce_product_variants(product_id, is_active);

CREATE TABLE IF NOT EXISTS commerce_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text,
  email text UNIQUE,
  phone text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS commerce_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  customer_id uuid NOT NULL REFERENCES commerce_customers(id),
  status text NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'paid', 'fulfilling', 'shipped', 'delivered', 'cancelled', 'refunded')),
  subtotal_toman bigint NOT NULL CHECK (subtotal_toman >= 0),
  shipping_toman bigint NOT NULL DEFAULT 0 CHECK (shipping_toman >= 0),
  discount_toman bigint NOT NULL DEFAULT 0 CHECK (discount_toman >= 0),
  total_toman bigint NOT NULL CHECK (total_toman >= 0 AND total_toman = subtotal_toman + shipping_toman - discount_toman),
  shipping_address jsonb CHECK (shipping_address IS NULL OR jsonb_typeof(shipping_address) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commerce_orders_customer
  ON commerce_orders(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS commerce_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES commerce_product_variants(id) ON DELETE RESTRICT,
  sku_snapshot text NOT NULL,
  title_snapshot text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_toman bigint NOT NULL CHECK (unit_price_toman >= 0),
  line_total_toman bigint NOT NULL
    CHECK (line_total_toman = quantity::bigint * unit_price_toman),
  UNIQUE (order_id, variant_id)
);

CREATE TABLE IF NOT EXISTS commerce_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES commerce_orders(id),
  provider text NOT NULL,
  provider_transaction_id text,
  amount_toman bigint NOT NULL CHECK (amount_toman >= 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'failed', 'refunded')),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_transaction_id)
);

CREATE INDEX IF NOT EXISTS idx_commerce_payments_order
  ON commerce_payments(order_id);

CREATE TABLE IF NOT EXISTS commerce_shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES commerce_orders(id),
  provider text,
  tracking_code text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'ready', 'shipped', 'delivered', 'returned')),
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
