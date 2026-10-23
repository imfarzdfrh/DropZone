export interface Product {
  id: number;
  name: string;
  category: string;
  subcategory: string;
  kind: 'physical' | 'digital';
  price: number;
  /** Optional illustrative pre-discount price. Show discounts only when > price. */
  compareAtPrice?: number;
  image: string;
  summary: string;
  platform: string;
  featured?: boolean;
  demoPopular?: boolean;
  legacyCategory?: string;
}
