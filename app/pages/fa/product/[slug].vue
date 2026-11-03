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

// This is a noindex demonstration listing and uses an explicitly illustrative price.
const slug = String(useRoute().params.slug || '');
const product = getProductBySlug(slug, products);
if (!product) throw createError({ statusCode: 404, statusMessage: 'محصول پیدا نشد' });
</script>

<template>
  <ProductDetailPage :product="product!" language="fa" />
</template>
