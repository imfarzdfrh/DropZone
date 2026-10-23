<script setup lang="ts">
import { products } from '~/data/catalog';
import { getProductBySlug } from '~/utils/productRoutes';

// Demo listings are hidden when the real PostgreSQL catalog is enabled.
if (String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true') {
  throw createError({ statusCode: 404, statusMessage: 'Demo listing not available in the live catalog' });
}
const slug = String(useRoute().params.slug || '');
const product = getProductBySlug(slug, products);
if (!product) throw createError({ statusCode: 404, statusMessage: 'Product not found' });
</script>

<template>
  <ProductDetailPage :product="product!" language="en" />
</template>
