<script setup lang="ts">
import type { CommerceDeal } from '~/types/commerce'
import { formatToman } from '~/utils/commerce'
import { formatLocalizedNumber } from '~/utils/numberFormat'
import { productPhotoUrl } from '~/utils/curatedProductImages'
const api = useCommerceApi()

const props = defineProps<{ product: CommerceDeal }>()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const name = computed(() => fa.value ? props.product.title_fa : (props.product.title_en || props.product.title_fa))
const productImage = computed(() => api.mediaUrl(productPhotoUrl(props.product.slug, props.product.image_url)))
const imageFailed = ref(false)
watch(productImage, () => { imageFailed.value = false })
const regularPrice = computed(() => formatToman(props.product.regular_price_toman, fa.value ? 'fa' : 'en'))
const salePrice = computed(() => formatToman(props.product.sale_price_toman, fa.value ? 'fa' : 'en'))
const saved = computed(() => formatToman(props.product.saved_amount_toman, fa.value ? 'fa' : 'en'))
const percent = computed(() => formatLocalizedNumber(props.product.discount_percent, fa.value ? 'fa' : 'en'))

const { isFavorite, toggleFavorite } = useCommerceWishlist()
const favorited = computed(() => isFavorite(props.product.id))

const commerceCart = useCommerceCart()
async function addProduct() {
  // A deal advertises one exact SKU/variant and price; add that same variant.
  // The cart API revalidates its active status and stock before persisting it.
  await commerceCart.add(props.product.variant_id)
}

</script>

<template>
  <article class="dz-live-card dz-live-deal-card">
    <div class="dz-live-card-visual">
      <Button
        variant="ghost"
        size="icon"
        class="catalog-save"
        :aria-pressed="favorited"
        :aria-label="favorited
          ? (fa ? 'حذف از علاقه‌مندی‌ها' : 'Remove from favorites')
          : (fa ? 'افزودن به علاقه‌مندی‌ها' : 'Add to favorites')"
        @click="toggleFavorite(product)"
      >
        <StoreIcon name="heart" :size="20" />
      </Button>
      <NuxtLink :to="'/products/' + product.slug" class="dz-live-card-image" :aria-label="name">
        <span class="dz-live-deal-badge" :aria-label="fa ? percent + ' درصد تخفیف' : percent + ' percent off'">
          {{ percent }}% OFF
        </span>
        <img v-if="productImage && !imageFailed" :src="productImage" :alt="name" width="480" height="360" loading="lazy" decoding="async" @error="imageFailed = true">
        <span v-else class="dz-live-photo-missing">{{ fa ? 'تصویر واقعی این مدل در حال تکمیل است' : 'Model photo coming soon' }}</span>
      </NuxtLink>
    </div>
    <div class="dz-live-card-body">
      <span class="dz-live-brand">{{ product.brand_name || product.category_name_fa }}</span>
      <h3><NuxtLink :to="'/products/' + product.slug">{{ name }}</NuxtLink></h3>
      <p>{{ product.description_fa || (fa ? 'جزئیات بیشتر در صفحه محصول' : 'Details on the product page') }}</p>
      <div class="dz-live-deal-pricing">
        <del class="dz-live-deal-old-price"><bdi>{{ regularPrice }}</bdi> {{ fa ? 'تومان' : 'Toman' }}</del>
        <strong class="dz-live-price"><bdi>{{ salePrice }}</bdi> <small>{{ fa ? 'تومان' : 'Toman' }}</small></strong>
        <span class="dz-live-deal-saving">{{ fa ? 'سود شما:' : 'You save:' }} <bdi>{{ saved }}</bdi> {{ fa ? 'تومان' : 'Toman' }}</span>
      </div>
      <AddToCartMotionButton
        block
        tone="outline"
        :disabled="commerceCart.busy.value || product.available_units < 1"
        :action="addProduct"
        :label="fa ? 'افزودن به سبد خرید' : 'Add to cart'"
        :success-label="fa ? 'به سبد اضافه شد' : 'Added to cart'"
        :error-label="fa ? 'افزودن ناموفق بود' : 'Could not add'"
        :aria-label="fa ? 'افزودن ' + name + ' به سبد خرید' : 'Add ' + name + ' to cart'"
        class="dz-live-cart-cta"
      />
    </div>
  </article>
</template>
