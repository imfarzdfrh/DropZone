/** Server-owned catalogue contract. Money is an integer-string amount in TOMAN. */
export interface CommerceProduct {
  id: string
  slug: string
  title_fa: string
  title_en: string | null
  description_fa: string | null
  image_url: string | null
  image_urls?: string[]
  kind: 'physical' | 'digital'
  category_slug: string
  category_name_fa: string
  brand_slug: string | null
  brand_name: string | null
  starting_price_toman: string | null
  available_units: number
}

export interface CommerceProductsResponse {
  data: CommerceProduct[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
  amountUnit: 'toman'
  currency: 'IRT'
}

/** Sale and list price must come from the same active and in-stock variant. */
export interface CommerceDeal extends CommerceProduct {
  variant_id: string
  variant_sku: string
  regular_price_toman: string
  sale_price_toman: string
  saved_amount_toman: string
  discount_percent: number
}

export interface CommerceDealsResponse {
  data: CommerceDeal[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
  amountUnit: 'toman'
  currency: 'IRT'
}

export interface CommerceCategory {
  slug: string
  name_fa: string
  name_en: string | null
  image_url: string | null
}

export interface CommerceBrand {
  slug: string
  name: string
  logo_url: string | null
}

export interface CommerceVariant {
  id: string
  sku: string
  title: string
  options: Record<string, unknown>
  price_toman: string
  sale_price_toman: string | null
  available_units: number
}

export interface CommerceProductDetail extends Omit<CommerceProduct, 'starting_price_toman' | 'available_units'> {
  specifications: Record<string, unknown>
  variants: CommerceVariant[]
}

export interface CommerceProductDetailResponse {
  data: CommerceProductDetail
  currency: 'IRT'
  amountUnit: 'toman'
}
