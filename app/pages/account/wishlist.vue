<script setup lang="ts">
import { products as skins } from '~/data/catalog';
const { t, locale } = useLocale();
const { favorites, toggleFavorite } = useWishlist();
const { addToCart } = useCart();
const { items: commerceItems, removeFavorite: removeCommerceFavorite } = useCommerceWishlist();
const savedItems = computed(() => skins.filter((skin) => favorites.value.includes(skin.id)));
useSeoMeta({ title: () => t('Wishlist | Dropzone'), description: () => t('Your saved Dropzone items.') });
</script>

<template>
  <AccountShell>
    <Card as="section" class="account-panel">
      <CardHeader class="account-section-heading">
        <div>
          <h2>{{ t('Your wishlist') }}</h2>
          <p>{{ t('Items saved in this browser.') }}</p>
        </div>
      </CardHeader>
      <article v-for="skin in savedItems" :key="skin.id" class="transaction-row">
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
        <Button size="sm" variant="ghost" :aria-label="`${t('Remove')} ${item.title_fa}`" @click="removeCommerceFavorite(item.id)">{{ t('Remove') }}</Button>
      </article>
      <p v-if="!savedItems.length && !commerceItems.length">
        {{ t('No saved items yet.') }} <NuxtLink to="/shop">{{ t('Explore the shop') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
      </p>
    </Card>
  </AccountShell>
</template>
