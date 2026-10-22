<script setup lang="ts">
import type { CommerceProductDetailResponse } from '~/types/commerce'
import { formatToman, isValidDiscount } from '~/utils/commerce'

const route = useRoute()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const url = computed(() => '/api/v1/products/' + encodeURIComponent(String(route.params.slug || '')))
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
useSeoMeta({
  title: () => title.value + ' | DROPZONE',
  description: () => description.value || title.value,
})
</script>

<template>
  <div class="storefront dz-store">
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
        <section v-if="error" class="dz-live-empty" role="alert">
          <h1>{{ fa ? 'محصول در دسترس نیست' : 'Product unavailable' }}</h1>
          <p>{{ fa ? 'ممکن است حذف شده یا هنوز منتشر نشده باشد. اگر خطای اتصال رخ داده، دوباره تلاش کن.' : 'This product may be unpublished, or the catalog may be temporarily unavailable.' }}</p>
          <div class="dz-live-detail-actions">
            <button class="dz-live-card-action" type="button" @click="refresh()">{{ fa ? 'تلاش دوباره' : 'Try again' }}</button>
            <NuxtLink class="dz-live-card-action" to="/shop">{{ fa ? 'بازگشت به فروشگاه' : 'Back to shop' }}</NuxtLink>
          </div>
        </section>
        <div v-else-if="product" class="dz-live-detail">
          <div class="dz-live-detail-visual">
            <img :src="product.image_url || '/images/catalog/setup.svg'" :alt="title" width="800" height="640">
          </div>
          <div class="dz-live-detail-info">
            <span class="section-kicker">DROPZONE / PRODUCT</span>
            <p class="dz-live-brand">{{ product.brand_name || product.category_name_fa }}</p>
            <h1>{{ title }}</h1>
            <p>{{ description }}</p>
            <div class="dz-live-variant-section">
              <h2>{{ fa ? 'مدل‌ها و قیمت‌ها' : 'Models and prices' }}</h2>
              <div v-if="product.variants.length" class="dz-live-variants">
                <div v-for="variant in product.variants" :key="variant.id" class="dz-live-variant">
                  <div>
                    <strong>{{ variant.title }}</strong>
                    <small><bdi>{{ variant.sku }}</bdi></small>
                    <span class="dz-live-stock" :class="{ out: variant.available_units < 1 }">
                      {{ variant.available_units > 0 ? (fa ? 'موجود' : 'In stock') : (fa ? 'ناموجود' : 'Out of stock') }}
                    </span>
                  </div>
                  <div class="dz-live-variant-price">
                    <del v-if="discounted(variant.price_toman, variant.sale_price_toman)"><bdi>{{ money(variant.price_toman) }}</bdi></del>
                    <strong><bdi>{{ money(variant.sale_price_toman || variant.price_toman) }}</bdi> {{ fa ? 'تومان' : 'Toman' }}</strong>
                  </div>
                </div>
              </div>
              <p v-else>{{ fa ? 'مدل فعالی برای این محصول ثبت نشده است.' : 'There are no active variants for this product.' }}</p>
            </div>
            <div class="dz-live-checkout-note">{{ fa ? 'امکان خرید آنلاین به‌زودی فعال می‌شود؛ فعلاً پرداخت یا ثبت سفارش انجام نمی‌شود.' : 'Online checkout is coming later. No payment or order is taken yet.' }}</div>
            <NuxtLink class="dz-live-card-action" to="/shop">{{ fa ? 'محصولات دیگر' : 'More products' }} ←</NuxtLink>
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
        <div v-else-if="status === 'pending'" class="dz-live-empty">{{ fa ? 'در حال دریافت محصول...' : 'Loading product...' }}</div>
      </StoreLayout>
    </main>
    <SiteFooter />
  </div>
</template>
