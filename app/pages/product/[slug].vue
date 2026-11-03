<script setup lang="ts">
import { products } from '~/data/catalog';
import { getProductBySlug } from '~/utils/productRoutes';

definePageMeta({
  middleware: [() => {
    if (String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true') {
      return navigateTo('/shop');
    }
  }],
});

// This URL is a clearly identified, noindex demonstration listing, not an active store product.
const slug = String(useRoute().params.slug || '');
const product = getProductBySlug(slug, products);
if (!product) throw createError({ statusCode: 404, statusMessage: 'Product not found' });
</script>

<template>
  <ProductDetailPage :product="product!" language="en" />
</template>
