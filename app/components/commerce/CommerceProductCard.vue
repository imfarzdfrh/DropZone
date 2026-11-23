<script setup lang="ts">
import type { CommerceProduct, CommerceProductDetailResponse } from '~/types/commerce'
import { formatToman } from '~/utils/commerce'
import { productPhotoUrl, categoryPreviewArtwork } from '~/utils/curatedProductImages'
const api = useCommerceApi()

const props = defineProps<{ product: CommerceProduct }>()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const name = computed(() => (fa.value ? props.product.title_fa : (props.product.title_en || props.product.title_fa)))
const description = computed(() => props.product.description_fa || (fa.value ? 'اطلاعات بیشتر در صفحه محصول' : 'More details on the product page'))
const price = computed(() => formatToman(props.product.starting_price_toman, fa.value ? 'fa' : 'en'))
const inStock = computed(() => props.product.available_units > 0)
const productImage = computed(() => api.mediaUrl(productPhotoUrl(props.product.slug, props.product.image_url)))
const imageFailed = ref(false)
watch(productImage, () => { imageFailed.value = false })
const hasPrice = computed(() => !!props.product.starting_price_toman && props.product.starting_price_toman !== '0')
const canPurchase = computed(() => inStock.value && hasPrice.value)

const { isFavorite, toggleFavorite } = useCommerceWishlist()
const favorited = computed(() => isFavorite(props.product.id))

const commerceCart = useCommerceCart()
async function addProduct() {
  const detail = await api.fetch<CommerceProductDetailResponse>(api.endpoint('/api/v1/products/') + encodeURIComponent(props.product.slug))
  const available = detail.data.variants.filter((variant) => variant.available_units > 0)
  if (!available.length) throw new Error('Product is out of stock')
  // The advertised starting price refers to the lowest-priced available variant.
  const priceOf = (variant: typeof available[number]) => BigInt(variant.sale_price_toman || variant.price_toman)
  available.sort((a, b) => priceOf(a) < priceOf(b) ? -1 : priceOf(a) > priceOf(b) ? 1 : 0)
  await commerceCart.add(available[0]!.id)
}

</script>

<template>
  <article class="dz-live-card">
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
      <NuxtLink class="dz-live-card-image" :to="'/products/' + product.slug" :aria-label="name">
        <img v-if="productImage && !imageFailed" :src="productImage" :alt="name" width="480" height="360" loading="lazy" decoding="async" @error="imageFailed = true">
        <span v-else class="dz-live-photo-missing dz-live-photo-illustrative">
          <img :src="categoryPreviewArtwork(product.category_slug)" alt="" aria-hidden="true" loading="lazy" width="160" height="126">
          <small>{{ fa ? 'تصویر نمادین دسته‌بندی؛ عکس مدل در حال تکمیل' : 'Category illustration — model photo pending' }}</small>
        </span>
      </NuxtLink>
    </div>
    <div class="dz-live-card-body">
      <span class="dz-live-brand">{{ product.brand_name || product.category_name_fa }}</span>
      <h3><NuxtLink :to="'/products/' + product.slug">{{ name }}</NuxtLink></h3>
      <p>{{ description }}</p>
      <p v-if="product.curated_seed" class="dz-live-curated-note">{{ fa ? 'کاتالوگ اولیه: قیمت و موجودی نیازمند تأیید فروشگاه' : 'Starter catalog: indicative price and inventory, not seller-verified' }}</p>
      <div class="dz-live-meta flex flex-wrap justify-between items-center gap-2.5 mt-auto">
        <strong v-if="hasPrice" class="dz-live-price"><bdi>{{ price }}</bdi> <small>{{ fa ? 'تومان' : 'Toman' }}</small></strong>
        <span v-else class="dz-live-price">{{ fa ? 'قیمت نامشخص' : 'Price unavailable' }}</span>
        <span class="dz-live-stock" :class="{ 'out': !inStock }">
          {{ inStock ? (product.curated_seed ? (fa ? 'موجودی نمایشی' : 'Demo availability') : (fa ? 'موجود' : 'In stock')) : (fa ? 'ناموجود' : 'Out of stock') }}
        </span>
      </div>
      <AddToCartMotionButton
        block
        tone="outline"
        :disabled="commerceCart.busy.value || !canPurchase"
        :action="addProduct"
        :label="!inStock ? (fa ? 'ناموجود' : 'Out of stock') : !hasPrice ? (fa ? 'قیمت نامشخص' : 'Price unavailable') : (fa ? 'افزودن به سبد خرید' : 'Add to cart')"
        :success-label="fa ? 'به سبد اضافه شد' : 'Added to cart'"
        :error-label="fa ? 'افزودن ناموفق بود' : 'Could not add'"
        :aria-label="fa ? 'افزودن ' + name + ' به سبد خرید' : 'Add ' + name + ' to cart'"
        class="dz-live-cart-cta"
      />
    </div>
  </article>
</template>
