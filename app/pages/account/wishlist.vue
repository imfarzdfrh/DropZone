<script setup lang="ts">
import { products as skins } from '~/data/catalog';
import type { CommerceProductDetailResponse } from '~/types/commerce';
const { t, locale } = useLocale();
const { favorites, toggleFavorite } = useWishlist();
const { addToCart } = useCart();
const { items: commerceItems, removeFavorite: removeCommerceFavorite } = useCommerceWishlist();
const api = useCommerceApi();
const commerceCart = useCommerceCart();
const commerceEnabled = String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true';
const savedItems = computed(() => skins.filter((skin) => favorites.value.includes(skin.id)));
const visibleSavedItems = computed(() => commerceEnabled ? [] : savedItems.value);
async function addCommerceFavorite(slug: string) {
  const detail = await api.fetch<CommerceProductDetailResponse>(
    api.endpoint('/api/v1/products/') + encodeURIComponent(slug),
  );
  const available = detail.data.variants.filter((variant) => variant.available_units > 0);
  if (!available.length) throw new Error('Product is out of stock');
  const priceOf = (variant: typeof available[number]) => BigInt(variant.sale_price_toman || variant.price_toman);
  available.sort((a, b) => priceOf(a) < priceOf(b) ? -1 : priceOf(a) > priceOf(b) ? 1 : 0);
  await commerceCart.add(available[0]!.id);
}
useSeoMeta({ title: () => t('Wishlist | Dropzone'), description: () => t('Your saved Dropzone items.') });
</script>

<template>
  <AccountShell>
    <Card as="section" class="account-panel">
      <CardHeader class="account-section-heading">
        <div>
          <h2>{{ t('Your wishlist') }}</h2>
          <p>{{ commerceEnabled
            ? (locale === 'fa' ? 'محصولات ذخیره‌شده در حساب کاربری شما.' : 'Products saved to your account.')
            : t('Items saved in this browser.') }}</p>
        </div>
      </CardHeader>
      <article v-for="skin in visibleSavedItems" :key="skin.id" class="transaction-row">
        <div class="transaction-description">
          <strong>{{ t(skin.name) }}</strong
          ><span>${{ skin.price.toFixed(2) }}</span>
        </div>
        <AddToCartMotionButton
          tone="primary"
          size="sm"
          :action="() => addToCart(skin.id)"
          :label="t('Add to cart')"
          :success-label="t('Added to cart')"
          :error-label="locale === 'fa' ? 'افزودن ناموفق بود' : 'Could not add to cart'"
        />
        <Button
          size="sm"
          variant="ghost"
          :aria-label="`${t('Remove')} ${t(skin.name)} ${t('from wishlist')}`"
          @click="toggleFavorite(skin.id)"
          >{{ t('Remove') }}</Button
        >
      </article>
      <article v-for="item in commerceItems" :key="item.id" class="transaction-row">
        <div class="transaction-description">
          <strong>{{ item.title_fa }}</strong>
        </div>
        <NuxtLink :to="'/products/' + item.slug">{{ t('View details') }}</NuxtLink>
        <AddToCartMotionButton
          v-if="commerceEnabled"
          tone="outline"
          size="sm"
          :disabled="commerceCart.busy.value"
          :action="() => addCommerceFavorite(item.slug)"
          :label="locale === 'fa' ? 'افزودن به سبد' : 'Add to cart'"
          :success-label="locale === 'fa' ? 'به سبد اضافه شد' : 'Added to cart'"
          :error-label="locale === 'fa' ? 'افزودن ناموفق بود' : 'Could not add'"
        />
        <Button size="sm" variant="ghost" :aria-label="`${t('Remove')} ${item.title_fa}`" @click="removeCommerceFavorite(item.id)">{{ t('Remove') }}</Button>
      </article>
      <p v-if="!visibleSavedItems.length && !commerceItems.length">
        {{ t('No saved items yet.') }} <NuxtLink to="/shop">{{ t('Explore the shop') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
      </p>
    </Card>
  </AccountShell>
</template>
