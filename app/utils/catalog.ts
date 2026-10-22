import type { Product } from '../types/product';
import { discountedProducts, isDiscounted } from './discounts.ts';

export interface CatalogFilters {
  category?: string;
  subcategory?: string;
  search?: string;
  kind?: string;
  platform?: string;
  budget?: string;
  sort?: string;
  collection?: string;
  /** Locale-aware search content, without replacing the original English indexed fields. */
  searchIndex?: (product: Product) => string;
  nameForSort?: (product: Product) => string;
  locale?: 'fa' | 'en';
}
export function filterProducts(products: Product[], filters: CatalogFilters): Product[] {
  const search = (filters.search || '').trim().toLowerCase();
  const result = products.filter((product) => {
    const legacy = ['Rifles', 'Knives', 'Pistols', 'Gloves'].includes(filters.category || '');
    return (
      (!filters.category ||
        (legacy
          ? product.legacyCategory === filters.category
          : product.category === filters.category)) &&
      (!filters.subcategory ||
        product.subcategory === filters.subcategory ||
        (filters.subcategory === 'digital-games' &&
          product.category === 'games' &&
          product.kind === 'digital')) &&
      (!search ||
        `${product.name} ${product.summary} ${product.platform} ${filters.searchIndex?.(product) ?? ''}`.toLowerCase().includes(search)) &&
      (!filters.kind || product.kind === filters.kind) &&
      (!filters.platform || product.platform.split(' / ').includes(filters.platform)) &&
      (!filters.budget || product.price <= Number(filters.budget)) &&
      (filters.collection !== 'featured' || product.featured) &&
      (filters.collection !== 'popular' || product.demoPopular) &&
      (filters.collection !== 'deals' || isDiscounted(product))
    );
  });
  // Sort deal collections by real percentage markdown by default; explicit sort wins.
  if (filters.collection === 'deals' && (!filters.sort || filters.sort === 'featured')) {
    const rank = discountedProducts(result);
    result.splice(0, result.length, ...rank);
  }
  if (filters.sort === 'price-low') result.sort((a, b) => a.price - b.price);
  if (filters.sort === 'price-high') result.sort((a, b) => b.price - a.price);
  if (filters.sort === 'name') {
    const collator = new Intl.Collator(filters.locale ?? 'en');
    result.sort((a, b) =>
      collator.compare(filters.nameForSort?.(a) ?? a.name, filters.nameForSort?.(b) ?? b.name),
    );
  }
  return result;
}
