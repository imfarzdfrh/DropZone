<script setup lang="ts">
import type { CommerceDealsResponse } from '~/types/commerce';
const api = useCommerceApi()

const { locale } = useLocale();
const fa = computed(() => locale.value === 'fa');
const { data, error, status, refresh } = await useFetch<CommerceDealsResponse>(
  api.endpoint('/api/v1/products/deals'),
  {
    query: { limit: 4, page: 1 },
  },
);
</script>

<template>
  <section class="dz-hot-deals dz-section dz-live-hot-deals" aria-labelledby="dz-hot-deals-title">
    <div class="dz-hot-deals-aura" aria-hidden="true" />
    <header class="dz-hot-deals-header">
      <div class="dz-hot-deals-copy">
        <p class="dz-hot-deals-kicker">
          <span class="dz-hot-deals-pulse" aria-hidden="true" />{{ fa ? 'تخفیف‌های داغ / پیشنهادهای واقعی' : 'HOT DEALS / REAL OFFERS' }}
        </p>
        <h2 id="dz-hot-deals-title">
          <span aria-hidden="true">🔥</span> {{ fa ? 'تخفیف‌های داغ' : 'Hot deals' }}
        </h2>
        <p>
          {{
            fa
              ? 'تخفیف‌های واقعی محصولات فعال، مستقیم از پنل مدیریت.'
              : 'Real markdowns on active products, published from the admin panel.'
          }}
        </p>
      </div>
      <Button variant="outline" to="/shop?collection=deals" class="dz-hot-deals-view-all">
        {{ fa ? 'مشاهده همه تخفیف‌ها' : 'View all deals' }}
        <StoreIcon name="arrow" :size="18" />
      </Button>
    </header>
    <CommerceLoadingGrid v-if="status === 'pending' && !data" :count="4" />
    <div v-else-if="error" class="dz-live-empty" role="alert">
      <p>{{ fa ? 'در حال حاضر دریافت تخفیف‌ها ممکن نیست.' : 'Deals could not be loaded.' }}</p>
      <button type="button" class="dz-live-card-action" @click="refresh()">
        {{ fa ? 'تلاش دوباره' : 'Retry' }}
      </button>
    </div>
    <div
      v-else-if="data?.data.length"
      class="dz-live-grid dz-live-deals-grid"
      :aria-busy="status === 'pending'"
    >
      <CommerceDealCard v-for="product in data.data" :key="product.id" :product="product" />
    </div>
    <div v-else-if="status !== 'pending'" class="dz-live-empty">
      <p>
        {{
          fa
            ? 'فعلاً محصول فعالی با تخفیف و موجودی قابل فروش وجود ندارد.'
            : 'No in-stock active products with a real discount right now.'
        }}
      </p>
    </div>
  </section>
</template>
