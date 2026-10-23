import type { Product } from '~/types/product';

/** Only valid, explicitly discounted products are eligible for deal UI. */
export function isDiscounted(product: Product): boolean {
  return typeof product.compareAtPrice === 'number'
    && Number.isFinite(product.price) && product.price > 0
    && Number.isFinite(product.compareAtPrice)
    && product.compareAtPrice > product.price;
}

/** Round for a clean percentage badge; savings calculations keep exact prices. */
export function discountPercent(product: Product): number {
  if (!isDiscounted(product)) return 0;
  return Math.round((1 - product.price / product.compareAtPrice!) * 100);
}

export function discountSaving(product: Product): number {
  if (!isDiscounted(product)) return 0;
  return Math.round((product.compareAtPrice! - product.price) * 100) / 100;
}

/** Sort largest percentage first; stable tie-breaks for SSR/hydration. */
export function discountedProducts(products: readonly Product[]): Product[] {
  return products.filter(isDiscounted).sort((a, b) =>
    discountPercent(b) - discountPercent(a)
    || discountSaving(b) - discountSaving(a)
    || a.id - b.id,
  );
}
