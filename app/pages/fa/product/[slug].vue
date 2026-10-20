<script setup lang="ts">
import { products } from '~/data/catalog';
import { getProductBySlug } from '~/utils/productRoutes';

const slug = String(useRoute().params.slug || '');
const product = getProductBySlug(slug, products);
if (!product) throw createError({ statusCode: 404, statusMessage: 'محصول پیدا نشد' });
</script>

<template>
  <ProductDetailPage :product="product!" language="fa" />
</template>
