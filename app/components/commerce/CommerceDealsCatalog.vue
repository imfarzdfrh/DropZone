<script setup lang="ts">
import type { CommerceDealsResponse } from '~/types/commerce'
const api = useCommerceApi()

const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const route = useRoute()
const router = useRouter()
const page = computed(() => {
  const raw = route.query.page
  const value = typeof raw === 'string' ? Number(raw) : 1
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, 100000) : 1
})
const { data, error, refresh, status } = await useFetch<CommerceDealsResponse>(api.endpoint('/api/v1/products/deals'), {
  query: computed(() => ({ limit: 12, page: page.value })),
})
function movePage(next: number) {
  if (next < 1 || next > (data.value?.pagination.totalPages || 1)) return
  void router.replace({ path: '/shop', query: { collection: 'deals', page: String(next) } })
}
</script>

<template>
  <section class="dz-live-catalog dz-live-deals-catalog" aria-labelledby="dz-deals-catalog-title">
    <div class="dz-live-heading">
      <span class="section-kicker">{{ fa ? 'دراپ‌زون / تخفیف‌های فروشگاه' : 'DROPZONE / LIVE DISCOUNTS' }}</span>
      <h1 id="dz-deals-catalog-title">{{ fa ? 'همه تخفیف‌های داغ' : 'All hot deals' }}</h1>
      <p>{{ fa ? 'قیمت‌های اصلی و تخفیف‌خورده از محصولات فعال فروشگاه دریافت می‌شوند.' : 'Original and sale prices come from live, active in-stock products.' }}</p>
      <NuxtLink to="/shop" class="dz-live-deals-back">{{ fa ? 'بازگشت به فروشگاه' : 'Back to shop' }} <StoreIcon name="arrow" :size="17" /></NuxtLink>
    </div>
    <CommerceLoadingGrid v-if="status === 'pending' && !data" :count="8" />
    <div v-else-if="error" class="dz-live-empty" role="alert">
      <p>{{ fa ? 'دریافت پیشنهادهای تخفیف‌دار ممکن نیست.' : 'Could not retrieve discounted products.' }}</p>
      <Button type="button" class="dz-live-card-action" @click="refresh()" variant="primary" size="sm">{{ fa ? 'تلاش دوباره' : 'Retry' }}</Button>
    </div>
    <template v-else>
      <div class="dz-live-count" role="status">
        <span>{{ fa ? 'محصولات تخفیف‌دار:' : 'Discounted products:' }} <strong>{{ data?.pagination.total ?? 0 }}</strong></span>
      </div>
      <div v-if="data?.data.length" class="dz-live-grid" :aria-busy="status === 'pending'">
        <CommerceDealCard v-for="product in data.data" :key="product.id" :product="product" />
      </div>
      <div v-else-if="status !== 'pending'" class="dz-live-empty">
        <p>{{ fa ? 'فعلاً محصول تخفیف‌دار فعالی موجود نیست.' : 'No eligible discounted products yet.' }}</p>
      </div>
      <nav v-if="data && data.pagination.totalPages > 1" class="dz-live-pagination" :aria-label="fa ? 'صفحه‌بندی تخفیف‌ها' : 'Deal pages'">
        <Button type="button" :disabled="page <= 1" @click="movePage(page - 1)" variant="outline" size="sm">{{ fa ? 'قبلی' : 'Previous' }}</Button>
        <span>{{ page }} / {{ data.pagination.totalPages }}</span>
        <Button type="button" :disabled="page  variant="outline" size="sm">= data.pagination.totalPages" @click="movePage(page + 1)">{{ fa ? 'بعدی' : 'Next' }}</Button>
      </nav>
    </template>
  </section>
</template>
