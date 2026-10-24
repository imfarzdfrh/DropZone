<script setup lang="ts">
import type { Product } from '~/types/product';
import { productHref } from '~/utils/productRoutes';
import { discountPercent, discountSaving, isDiscounted } from '~/utils/discounts';
const { t, locale } = useLocale();
const props = defineProps<{ product: Product }>();
const onSale = computed(() => isDiscounted(props.product));
const percent = computed(() => discountPercent(props.product));
const saved = computed(() => discountSaving(props.product));
const { addToCart } = useCart();
const { favorites, toggleFavorite } = useWishlist();
</script>
<template>
  <Card as="article" class="catalog-product product-card">
    <div class="catalog-product-visual">
      <Button
        variant="ghost"
        size="icon"
        class="catalog-save"
        :aria-label="
          favorites.includes(product.id)
            ? `${t('Remove')} ${t(product.name)} ${t('from favorites')}`
            : t('Add to favorites')
        "
        :aria-pressed="favorites.includes(product.id)"
        @click="toggleFavorite(product.id)"
        ><StoreIcon name="heart" :size="20"
      /></Button>
      <span v-if="onSale" class="dz-product-discount" :aria-label="`${percent}% ${t('off')}`">
        −{{ percent }}% <span>{{ t('OFF') }}</span>
      </span>
      <NuxtLink :to="productHref(product, locale)" class="catalog-product-image-link" :aria-label="t(product.name)">
        <img
          :src="product.image"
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
      <CardTitle><NuxtLink :to="productHref(product, locale)">{{ t(product.name) }}</NuxtLink></CardTitle>
      <CardDescription>{{ t(product.summary) }}</CardDescription>
      <div class="catalog-product-price" :class="{ 'has-discount': onSale }">
        <bdi>${{ product.price.toFixed(2) }}</bdi>
        <del v-if="onSale" class="dz-previous-price"><bdi>${{ product.compareAtPrice!.toFixed(2) }}</bdi></del>
        <span>{{ onSale ? t('Demo offer') : t('Sample price') }}</span>
      </div>
      <span v-if="onSale" class="dz-price-saving">{{ t('You save') }} <bdi>${{ saved.toFixed(2) }}</bdi></span>
      <AddToCartMotionButton
        block
        tone="outline"
        :action="() => addToCart(product.id)"
        :label="t('Add to cart')"
        :success-label="t('Added to cart')"
        :error-label="locale === 'fa' ? 'افزودن ناموفق بود' : 'Could not add'"
        :aria-label="`${t('Add')} ${t(product.name)} ${t('to cart')}`"
      />
    </CardContent>
  </Card>
</template>
