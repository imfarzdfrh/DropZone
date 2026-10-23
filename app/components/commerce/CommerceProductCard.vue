<script setup lang="ts">
import type { CommerceProduct } from '~/types/commerce'
import { formatToman } from '~/utils/commerce'

const props = defineProps<{ product: CommerceProduct }>()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const name = computed(() => (fa.value ? props.product.title_fa : (props.product.title_en || props.product.title_fa)))
const description = computed(() => props.product.description_fa || (fa.value ? 'اطلاعات بیشتر در صفحه محصول' : 'More details on the product page'))
const price = computed(() => formatToman(props.product.starting_price_toman, fa.value ? 'fa' : 'en'))
const inStock = computed(() => props.product.available_units > 0)

const { isFavorite, toggleFavorite } = useCommerceWishlist()
const favorited = computed(() => isFavorite(props.product.id))
</script>

<template>
  <article class="dz-live-card">
    <div class="dz-live-card-visual"><button type="button" class="dz-live-heart" :class="{ 'is-active': favorited }" :aria-pressed="favorited" :aria-label="favorited ? (fa ? 'حذف از علاقه‌مندی‌ها' : 'Remove from favorites') : (fa ? 'افزودن به علاقه‌مندی‌ها' : 'Add to favorites')" @click="toggleFavorite(product)"><svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" /></svg></button><NuxtLink class="dz-live-card-image" :to="'/products/' + product.slug" :aria-label="name">
      <span class="dz-live-kind">{{ product.kind === 'digital' ? (fa ? 'دیجیتال' : 'Digital') : (fa ? 'فیزیکی' : 'Physical') }}</span>
      <img :src="product.image_url || '/images/catalog/setup.svg'" :alt="name" width="480" height="360" loading="lazy">
    </NuxtLink></div>
    <div class="dz-live-card-body">
      <span class="dz-live-brand">{{ product.brand_name || product.category_name_fa }}</span>
      <h3><NuxtLink :to="'/products/' + product.slug">{{ name }}</NuxtLink></h3>
      <p>{{ description }}</p>
      <div class="dz-live-meta">
        <strong v-if="product.starting_price_toman" class="dz-live-price"><bdi>{{ price }}</bdi> <small>{{ fa ? 'تومان' : 'Toman' }}</small></strong>
        <span v-else class="dz-live-price">{{ price }}</span>
        <span class="dz-live-stock" :class="{ 'out': !inStock }">
          {{ inStock ? (fa ? 'موجود' : 'In stock') : (fa ? 'ناموجود' : 'Out of stock') }}
        </span>
      </div>
      <NuxtLink class="dz-live-card-action" :to="'/products/' + product.slug">
        {{ fa ? 'مشاهده مشخصات' : 'View details' }}
      </NuxtLink>
    </div>
  </article>
</template>
