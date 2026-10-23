<script setup lang="ts">
import type { CommerceDeal } from '~/types/commerce'
import { formatToman } from '~/utils/commerce'

const props = defineProps<{ product: CommerceDeal }>()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const name = computed(() => fa.value ? props.product.title_fa : (props.product.title_en || props.product.title_fa))
const regularPrice = computed(() => formatToman(props.product.regular_price_toman, fa.value ? 'fa' : 'en'))
const salePrice = computed(() => formatToman(props.product.sale_price_toman, fa.value ? 'fa' : 'en'))
const saved = computed(() => formatToman(props.product.saved_amount_toman, fa.value ? 'fa' : 'en'))
const percent = computed(() => new Intl.NumberFormat(fa.value ? 'fa-IR' : 'en-US').format(props.product.discount_percent))

const { isFavorite, toggleFavorite } = useCommerceWishlist()
const favorited = computed(() => isFavorite(props.product.id))
</script>

<template>
  <article class="dz-live-card dz-live-deal-card">
    <div class="dz-live-card-visual"><button type="button" class="dz-live-heart" :class="{ 'is-active': favorited }" :aria-pressed="favorited" :aria-label="favorited ? (fa ? 'حذف از علاقه‌مندی‌ها' : 'Remove from favorites') : (fa ? 'افزودن به علاقه‌مندی‌ها' : 'Add to favorites')" @click="toggleFavorite(product)"><svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" /></svg></button><NuxtLink :to="'/products/' + product.slug" class="dz-live-card-image" :aria-label="name">
      <span class="dz-live-deal-badge" :aria-label="fa ? percent + ' درصد تخفیف' : percent + ' percent off'">
        {{ percent }}% OFF
      </span>
      <img :src="product.image_url || '/images/catalog/setup.svg'" :alt="name" width="480" height="360" loading="lazy">
    </NuxtLink></div>
    <div class="dz-live-card-body">
      <span class="dz-live-brand">{{ product.brand_name || product.category_name_fa }}</span>
      <h3><NuxtLink :to="'/products/' + product.slug">{{ name }}</NuxtLink></h3>
      <p>{{ product.description_fa || (fa ? 'جزئیات بیشتر در صفحه محصول' : 'Details on the product page') }}</p>
      <div class="dz-live-deal-pricing">
        <del class="dz-live-deal-old-price"><bdi>{{ regularPrice }}</bdi> {{ fa ? 'تومان' : 'Toman' }}</del>
        <strong class="dz-live-price"><bdi>{{ salePrice }}</bdi> <small>{{ fa ? 'تومان' : 'Toman' }}</small></strong>
        <span class="dz-live-deal-saving">{{ fa ? 'سود شما:' : 'You save:' }} <bdi>{{ saved }}</bdi> {{ fa ? 'تومان' : 'Toman' }}</span>
      </div>
      <NuxtLink class="dz-live-card-action" :to="'/products/' + product.slug">
        {{ fa ? 'مشاهده محصول' : 'View product' }}
      </NuxtLink>
    </div>
  </article>
</template>
