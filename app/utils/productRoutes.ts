import type { Product } from '~/types/product';

export type ProductLanguage = 'fa' | 'en';

export function productSlug(product: Pick<Product, 'name' | 'id'>): string {
  const name = product.name.normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (name || 'product') + '-' + product.id;
}

export function productHref(product: Pick<Product, 'name' | 'id'>, language: ProductLanguage = 'en') {
  return (language === 'fa' ? '/fa' : '') + '/product/' + productSlug(product);
}

export function getProductBySlug(slug: string, products: Product[]): Product | undefined {
  return products.find((product) => productSlug(product) === slug);
}
