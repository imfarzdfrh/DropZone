export interface Product {
  id: number;
  name: string;
  category: string;
  subcategory: string;
  kind: 'physical' | 'digital';
  price: number;
  image: string;
  summary: string;
  platform: string;
  featured?: boolean;
  demoPopular?: boolean;
  slug?: string;
  nameFa?: string;
  summaryFa?: string;
  description?: string;
  descriptionFa?: string;
  currency?: 'IRR' | 'USD' | 'EUR';
  stock?: number;
  isReal?: boolean;
  legacyCategory?: string;
}
