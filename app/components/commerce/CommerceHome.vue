<script setup lang="ts">
import type { CommerceProductsResponse } from '~/types/commerce'
defineProps<{
  data: CommerceProductsResponse | null | undefined
  error: boolean
  status: 'idle' | 'pending' | 'success' | 'error'
}>()
const emit = defineEmits<{ refresh: [] }>()

const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
</script>

<template>
  <section class="dz-section dz-live-home" aria-labelledby="dz-live-home-title">
    <div class="dz-section-heading">
      <div>
        <h2 id="dz-live-home-title">{{ fa ? 'تازه‌ترین محصولات' : 'Latest products' }}</h2>
      </div>
      <Button variant="ghost" to="/shop">{{ fa ? 'مشاهده فروشگاه' : 'Browse the store' }} <StoreIcon name="arrow" :size="18" /></Button>
    </div>
    <p class="dz-live-home-description">{{ fa ? 'مستقیم از پنل مدیریت و دیتابیس فروشگاه' : 'Published from our live catalog.' }}</p>
    <CommerceLoadingGrid v-if="status === 'pending' && !data" :count="8" />
    <div v-else-if="error" class="dz-live-empty" role="alert">
      <p>{{ fa ? 'فعلاً امکان دریافت محصولات وجود ندارد.' : 'The live catalog is currently unavailable.' }}</p>
      <Button type="button" class="dz-live-card-action" @click="emit('refresh')" variant="primary" size="sm">{{ fa ? 'تلاش دوباره' : 'Retry' }}</Button>
    </div>
    <div v-else-if="data?.data.length" class="dz-live-grid" :aria-busy="status === 'pending'">
      <CommerceProductCard v-for="item in data.data" :key="item.id" :product="item" />
    </div>
    <div v-else-if="status !== 'pending'" class="dz-live-empty">
      <p>{{ fa ? 'هنوز محصول منتشرشده‌ای وجود ندارد. محصولات را از پنل مدیریت فعال کن.' : 'No published products yet.' }}</p>
    </div>
  </section>
</template>
