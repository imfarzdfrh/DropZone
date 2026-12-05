<script setup lang="ts">
import type { CommerceProductDetailResponse, CommerceProductsResponse } from '~/types/commerce'
import { formatToman, isValidDiscount } from '~/utils/commerce'
import { galleryImages } from '~/utils/productMediaClient'
import { productPhotoUrl } from '~/utils/curatedProductImages'
const api = useCommerceApi()

const route = useRoute()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const url = computed(() => api.endpoint('/api/v1/products/' + encodeURIComponent(String(route.params.slug || ''))))
const { data, status, error, refresh } = await useFetch<CommerceProductDetailResponse>(url)
const product = computed(() => data.value?.data)
const title = computed(() => {
  if (!product.value) return fa.value ? 'محصول' : 'Product'
  return fa.value ? product.value.title_fa : (product.value.title_en || product.value.title_fa)
})
const description = computed(() => product.value?.description_fa || '')
const specs = computed(() => Object.entries(product.value?.specifications || {}))
const money = (price: string | null | undefined) => formatToman(price, fa.value ? 'fa' : 'en')
const discounted = isValidDiscount
const hasPrice = (amount: string) => /^[1-9][0-9]*$/.test(amount)
const commerceCart = useCommerceCart()
const cartFeedback = ref('')
const cartFailure = ref('')
async function addToCart(id: string) {
  cartFeedback.value = ''
  cartFailure.value = ''
  try {
    await commerceCart.add(id)
    cartFeedback.value = fa.value ? 'به سبد خرید اضافه شد.' : 'Added to cart.'
  } catch (error: unknown) {
    cartFailure.value = (error as { data?: { statusMessage?: string } })?.data?.statusMessage ||
      (fa.value ? 'افزودن به سبد خرید ناموفق بود.' : 'Could not add to cart.')
    // Let the button show an error rather than a false successful animation.
    throw error
  }
}

// Live products keep PostgreSQL prices/stock and never reuse the demo catalog.
const relatedParams = computed(() => ({ category: product.value?.category_slug || '__none__', limit: '5' }))
const { data: suggestions } = await useFetch<CommerceProductsResponse>(api.endpoint('/api/v1/products'), { query: relatedParams })
const relatedProducts = computed(() => (suggestions.value?.data || []).filter((item) => item.id !== product.value?.id).slice(0, 4))
const { public: publicConfig } = useRuntimeConfig()
const siteOrigin = computed(() => {
  try {
    const url = new URL(String(publicConfig.siteUrl || ''))
    return ['https:', 'http:'].includes(url.protocol) ? url.origin : ''
  } catch { return '' }
})
const canonical = computed(() => siteOrigin.value && product.value
  ? siteOrigin.value + '/products/' + encodeURIComponent(product.value.slug)
  : '')
const productImage = computed(() => {
  if (!product.value) return ''
  const cover = productPhotoUrl(product.value.slug, product.value.image_url)
  const raw = api.mediaUrl(galleryImages(product.value.image_urls, cover)[0])
  if (!siteOrigin.value) return raw
  try { return new URL(raw, siteOrigin.value).href } catch { return '' }
})
useHead(() => {
  if (!canonical.value || !product.value) return {}
  const schema = [
    { '@context': 'https://schema.org', '@type': 'Product', name: title.value,
      description: description.value || title.value, ...(productImage.value ? { image: [productImage.value] } : {}), url: canonical.value },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteOrigin.value + '/' },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: siteOrigin.value + '/shop' },
      { '@type': 'ListItem', position: 3, name: title.value, item: canonical.value },
    ] },
  ]
  return {
    link: [{ rel: 'canonical', href: canonical.value }],
    script: schema.map((value) => ({
      type: 'application/ld+json',
      innerHTML: JSON.stringify(value).replace(/</g, '\\u003c'),
    })),
  }
})
useSeoMeta({
  title: () => title.value + ' | DROPZONE',
  description: () => description.value || title.value,
  ogTitle: () => title.value + ' | DROPZONE',
  ogDescription: () => description.value || title.value,
  ogImage: () => productImage.value || undefined,
  twitterCard: 'summary_large_image',
  // No verified checkout, offers or moderated reviews yet: never index prematurely.
  robots: 'noindex,follow',
})
</script>

<template>
  <div class="storefront dz-store dz-product-page">
    <SiteHeader />
    <main>
      <StoreLayout>
        <nav class="dz-breadcrumb" :aria-label="fa ? 'مسیر صفحه' : 'Breadcrumb'">
          <NuxtLink to="/">{{ fa ? 'خانه' : 'Home' }}</NuxtLink>
          <StoreIcon name="next" :size="14" />
          <NuxtLink to="/shop">{{ fa ? 'فروشگاه' : 'Shop' }}</NuxtLink>
          <StoreIcon name="next" :size="14" />
          <span aria-current="page">{{ title }}</span>
        </nav>
        <CommerceLoadingGrid v-if="status === 'pending' && !product" detail />
        <section v-else-if="error" class="dz-live-empty" role="alert">
          <h1>{{ fa ? 'محصول در دسترس نیست' : 'Product unavailable' }}</h1>
          <p>{{ fa ? 'ممکن است حذف شده یا هنوز منتشر نشده باشد. اگر خطای اتصال رخ داده، دوباره تلاش کن.' : 'This product may be unpublished, or the catalog may be temporarily unavailable.' }}</p>
          <div class="dz-live-detail-actions">
            <Button class="dz-live-card-action" type="button" @click="refresh()" variant="primary" size="sm">{{ fa ? 'تلاش دوباره' : 'Try again' }}</Button>
            <Button class="dz-live-card-action" to="/shop" variant="primary" size="sm">{{ fa ? 'بازگشت به فروشگاه' : 'Back to shop' }}</Button>
          </div>
        </section>
        <div v-else-if="product" class="dz-live-detail">
          <CommerceProductGallery :images="product.image_urls" :cover="product.image_url" :category="product.category_slug" :slug="product.slug" :title="title" />
          <div class="dz-live-detail-info">
            <span class="section-kicker">DROPZONE / PRODUCT</span>
            <p class="dz-live-brand">{{ product.brand_name || product.category_name_fa }}</p>
            <h1>{{ title }}</h1>
            <p>{{ description }}</p>
            <p v-if="product.curated_seed" class="dz-live-curated-note">{{ fa ? 'محصول کاتالوگ اولیه است؛ قیمت و موجودی ثبت‌شده لزوماً تأیید تأمین‌کننده نیست.' : 'Starter catalog product: price and inventory have not been supplier-verified.' }}</p>
            <div class="dz-live-variant-section">
              <h2>{{ fa ? 'مدل‌ها و قیمت‌ها' : 'Models and prices' }}</h2>
              <div v-if="product.variants.length" class="dz-live-variants">
                <div v-for="variant in product.variants" :key="variant.id" class="dz-live-variant">
                  <div>
                    <strong>{{ variant.title }}</strong>
                    <small><bdi>{{ variant.sku }}</bdi></small>
                    <span class="dz-live-stock" :class="{ out: variant.available_units < 1 }">
                      {{ variant.available_units > 0 ? (variant.curated_seed ? (fa ? 'موجودی نمایشی' : 'Demo stock') : (fa ? 'موجود' : 'In stock')) : (fa ? 'ناموجود' : 'Out of stock') }}
                    </span>
                  </div>
                  <div class="dz-live-variant-price">
                    <del v-if="discounted(variant.price_toman, variant.sale_price_toman)"><bdi>{{ money(variant.price_toman) }}</bdi></del>
                    <strong v-if="hasPrice(variant.price_toman)"><bdi>{{ money(variant.sale_price_toman || variant.price_toman) }}</bdi> {{ fa ? 'تومان' : 'Toman' }}</strong>
                    <strong v-else>{{ fa ? 'قیمت نامشخص' : 'Price unavailable' }}</strong>
                    <small v-if="variant.curated_seed" class="dz-live-curated-variant">{{ fa ? 'قیمت تقریبی؛ تأیید نشده' : 'Indicative, unverified price' }}</small>
                    <AddToCartMotionButton
                      class="mt-2"
                      tone="primary"
                      size="sm"
                      :disabled="commerceCart.busy.value || variant.available_units < 1 || !hasPrice(variant.price_toman)"
                      :action="() => addToCart(variant.id)"
                      :label="variant.available_units < 1 ? (fa ? 'ناموجود' : 'Out of stock') : !hasPrice(variant.price_toman) ? (fa ? 'قیمت نامشخص' : 'Price unavailable') : (fa ? 'افزودن به سبد' : 'Add to cart')"
                      :success-label="fa ? 'به سبد اضافه شد' : 'Added to cart'"
                      :error-label="fa ? 'افزودن ناموفق بود' : 'Could not add'"
                    />
                  </div>
                </div>
              </div>
              <p v-else>{{ fa ? 'مدل فعالی برای این محصول ثبت نشده است.' : 'There are no active variants for this product.' }}</p>
            </div>
            <div v-if="cartFailure" class="dz-live-cart-warning" role="alert">{{ cartFailure }}</div>
            <div v-if="cartFeedback" class="dz-live-cart-success" role="status">
              {{ cartFeedback }} <NuxtLink to="/cart">{{ fa ? 'مشاهده سبد خرید' : 'View cart' }} ↗</NuxtLink>
            </div>
            <div class="dz-live-checkout-note">{{ fa ? 'می‌توانی کالاها را در سبد خرید ذخیره کنی، ولی فعلاً سفارش و پرداخت آنلاین فعال نیست.' :
              'You can save items to your cart, but checkout and payments are not enabled yet.' }}</div>
            <Button class="dz-live-card-action" to="/shop" variant="primary" size="sm">{{ fa ? 'محصولات دیگر' : 'More products' }} ←</Button>
          </div>
          <section v-if="specs.length" class="dz-live-specs">
            <h2>{{ fa ? 'مشخصات فنی' : 'Specifications' }}</h2>
            <dl>
              <div v-for="spec in specs" :key="spec[0]">
                <dt>{{ spec[0] }}</dt>
                <dd>{{ typeof spec[1] === 'object' ? JSON.stringify(spec[1]) : String(spec[1]) }}</dd>
              </div>
            </dl>
          </section>
        </div>
        <section v-if="product" class="dz-pdp-content">
          <div class="dz-pdp-panel">
            <span class="dz-pdp-kicker">PRODUCT / DETAILS</span>
            <h2>{{ fa ? 'درباره محصول' : 'About this product' }}</h2>
            <p>{{ description || (fa ? 'اطلاعات بیشتری برای این محصول ثبت نشده است.' : 'No additional details are available for this product.') }}</p>
          </div>
          <div class="dz-pdp-panel">
            <span class="dz-pdp-kicker">COMMUNITY</span>
            <h2>{{ fa ? 'نظرات خریداران' : 'Customer reviews' }}</h2>
            <div class="dz-pdp-no-reviews">
              <h3>{{ fa ? 'هنوز نظر تأییدشده‌ای وجود ندارد' : 'No verified reviews yet' }}</h3>
              <p>{{ fa ? 'در حال حاضر نظری برای این محصول ثبت نشده است.' : 'There are no reviews for this product at this time.' }}</p>
            </div>
          </div>
        </section>
        <section v-if="product && relatedProducts.length" class="dz-pdp-related">
          <div class="dz-pdp-related-heading">
            <div><span class="dz-pdp-kicker">DISCOVER MORE</span><h2>{{ fa ? 'محصولات مرتبط' : 'Related products' }}</h2></div>
            <NuxtLink :to="'/shop?category=' + product.category_slug">{{ fa ? 'مشاهده دسته‌بندی' : 'Browse category' }} <StoreIcon name="arrow" :size="17" /></NuxtLink>
          </div>
          <div class="dz-live-grid">
            <CommerceProductCard v-for="item in relatedProducts" :key="item.id" :product="item" />
          </div>
        </section>
      </StoreLayout>
    </main>
    <SiteFooter />
  </div>
</template>

<!-- Product styling stays on product routes; not globally bundled. -->
<style src="../../assets/css/product-detail.css"></style>
