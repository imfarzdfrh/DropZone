<script setup lang="ts">
import { products } from '~/data/catalog';
import { getProductBySlug } from '~/utils/productRoutes';

// Keep illustrative USD/demo listings out of the live catalog.
if (String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true') {
  throw createError({ statusCode: 404, statusMessage: 'Demo listing not available in the live catalog' });
}
const slug = String(useRoute().params.slug || '');
const product = getProductBySlug(slug, products);
if (!product) throw createError({ statusCode: 404, statusMessage: 'محصول پیدا نشد' });
</script>

<template>
  <ProductDetailPage :product="product!" language="fa" />
</template>
