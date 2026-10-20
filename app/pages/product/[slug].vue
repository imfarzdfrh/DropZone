<script setup lang="ts">
import { products } from '~/data/catalog';
import { getProductBySlug } from '~/utils/productRoutes';
import type { Product } from '~/types/product';

const slug = String(useRoute().params.slug || '');
const demo = getProductBySlug(slug, products);
const liveCatalog = useRuntimeConfig().public.catalogMode === 'live';
const { data: product } = await useAsyncData<Product | null>(
  'product-detail-' + slug,
  async () => {
    if (demo && !liveCatalog) return demo;
    if (!liveCatalog) return null;
    try { return await $fetch<Product>('/api/products/' + encodeURIComponent(slug)); }
    catch (error: unknown) {
      const fault = error as { statusCode?: number; status?: number };
      if (fault?.statusCode === 404 || fault?.status === 404) return null;
      throw error;
    }
  },
  { default: () => null },
);
if (!product.value) throw createError({ statusCode: 404, statusMessage: 'Product not found' });
</script>

<template>
  <ProductDetailPage :product="product!" language="en" />
</template>
