<script setup lang="ts">
import type { Product } from '~/types/product';
import { productHref } from '~/utils/productRoutes';
const { t, locale } = useLocale();
const props = defineProps<{ product: Product }>();
const { addToCart } = useCart();
const { favorites, toggleFavorite } = useWishlist();
const added = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
function add(id: number) {
  if (props.product.isReal) return;
  addToCart(id);
  added.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => (added.value = false), 1600);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>
<template>
  <Card as="article" class="catalog-product product-card">
    <div class="catalog-product-visual">
      <span class="product-kind"
        ><StoreIcon :name="product.kind === 'digital' ? 'download' : 'package'" :size="14" />{{
          product.kind === 'digital' ? t('Digital') : t('Physical')
        }}</span
      >
      <Button
        variant="ghost"
        size="icon"
        class="catalog-save"
        :aria-label="
          !product.isReal && favorites.includes(product.id)
            ? `${t('Remove')} ${t(product.name)} ${t('from favorites')}`
            : t('Add to favorites')
        "
        :aria-pressed="favorites.includes(product.id)"
         :disabled="product.isReal" @click="toggleFavorite(product.id)"
        ><StoreIcon name="heart" :size="20"
      /></Button>
      <NuxtLink :to="productHref(product, locale)" class="catalog-product-image-link" :aria-label="t(product.name)">
      <img :src="product.image"
        :alt="`${t(product.name)} — ${t('Illustrative product image')}`"
        width="480"
        height="360"
        loading="lazy"
      >
      </NuxtLink>
    </div>
    <CardContent class="catalog-product-content">
      <span class="catalog-platform"
        ><bdi>{{ product.platform }}</bdi></span
      >
      <CardTitle><NuxtLink :to="productHref(product, locale)">{{ product.isReal && locale === 'fa' ? (product.nameFa || product.name) : t(product.name) }}</NuxtLink></CardTitle>
      <CardDescription>{{ product.isReal && locale === 'fa' ? (product.summaryFa || product.summary) : t(product.summary) }}</CardDescription>
      <div class="catalog-product-price">
        <bdi>{{ product.currency === 'IRR' ? 'IRR ' + product.price.toLocaleString('en-US') : (product.currency || 'USD') + ' ' + product.price.toFixed(2) }}</bdi
        ><span>{{ product.isReal ? (locale === 'fa' ? 'قیمت ثبت‌شده' : 'Listed price') : t('Sample price') }}</span>
      </div>
      <Button v-if="product.isReal" variant="outline" block :to="productHref(product, locale)">{{ locale === 'fa' ? 'مشاهده محصول' : 'View details' }}</Button>
      <Button v-else
        variant="outline"
        block
        :class="{ 'dz-added-to-cart': added }"
        :aria-label="`${t('Add')} ${t(product.name)} ${t('to cart')}`"
        @click="add(product.id)"
        ><StoreIcon :name="added ? 'check' : 'cart'" :size="18" /><span aria-live="polite">{{
          added ? t('Added to cart') : t('Add to cart')
        }}</span></Button
      >
    </CardContent>
  </Card>
</template>
