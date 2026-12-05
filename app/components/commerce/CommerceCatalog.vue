<script setup lang="ts">
import type { CommerceBrand, CommerceCategory, CommerceProductsResponse } from '~/types/commerce'
const api = useCommerceApi()

const route = useRoute()
const router = useRouter()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const read = (key: string) => typeof route.query[key] === 'string' ? String(route.query[key]) : ''
const category = computed(() => read('category'))
const brand = computed(() => read('brand'))
const search = computed(() => read('search'))
const page = computed(() => {
  const value = Number(read('page') || '1')
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, 100000) : 1
})
const searchText = ref(search.value)
watch(search, (value) => { searchText.value = value })

const params = computed(() => ({
  page: String(page.value),
  limit: '12',
  ...(category.value ? { category: category.value } : {}),
  ...(brand.value ? { brand: brand.value } : {}),
  ...(search.value ? { q: search.value } : {}),
}))
// Independent public catalog requests start together rather than awaiting each one.
const productsRequest = useFetch<CommerceProductsResponse>(api.endpoint('/api/v1/products'), {
  query: params,
})
const categoriesRequest = useFetch<{ data: CommerceCategory[] }>(api.endpoint('/api/v1/categories'))
const brandsRequest = useFetch<{ data: CommerceBrand[] }>(api.endpoint('/api/v1/brands'))
const [
  { data, status, error, refresh },
  { data: categoriesResponse, error: categoriesError },
  { data: brandsResponse, error: brandsError },
] = await Promise.all([productsRequest, categoriesRequest, brandsRequest])
const categories = computed(() => categoriesResponse.value?.data || [])
const brands = computed(() => brandsResponse.value?.data || [])
const categoryModel = computed({
  get: () => category.value,
  set: (value: string) => changeFilter('category', value),
})
const brandModel = computed({
  get: () => brand.value,
  set: (value: string) => changeFilter('brand', value),
})
function changeFilter(key: string, value: string) {
  void router.replace({ path: '/shop', query: { ...route.query, [key]: value || undefined, page: undefined, subcategory: undefined } })
}
function submitSearch() {
  changeFilter('search', searchText.value.trim())
}
function movePage(next: number) {
  if (next < 1 || next > (data.value?.pagination.totalPages || 1)) return
  void router.replace({ path: '/shop', query: { ...route.query, page: String(next) } })
}
function clearFilters() {
  searchText.value = ''
  void router.replace({ path: '/shop', query: {} })
}
</script>

<template>
  <section class="dz-live-catalog" aria-labelledby="dz-live-catalog-title">
    <div class="dz-live-heading">
      <span class="section-kicker">{{ fa ? 'دراپ‌زون / محصولات فروشگاه' : 'DROPZONE / LIVE CATALOG' }}</span>
      <h1 id="dz-live-catalog-title">{{ fa ? 'محصولات فروشگاه' : 'Shop gaming gear' }}</h1>
      <p>{{ fa ? 'جدیدترین محصولات فروشگاه را بررسی و مدل مناسب خود را انتخاب کنید.' : 'Explore our product selection and find the right gear for you.' }}</p>
    </div>
    <div class="dz-live-filters">
      <form class="dz-live-search" role="search" @submit.prevent="submitSearch">
        <label for="live-search">{{ fa ? 'جستجوی محصول' : 'Search products' }}</label>
        <div class="dz-live-search-row">
          <input id="live-search" v-model="searchText" type="search" :placeholder="fa ? 'نام محصول...' : 'Product name...'" maxlength="100">
          <Button type="submit" variant="primary">{{ fa ? 'جستجو' : 'Search' }}</Button>
        </div>
      </form>
      <div class="dz-live-field">
        <label for="live-category">{{ fa ? 'دسته‌بندی' : 'Category' }}</label>
        <select id="live-category" v-model="categoryModel" :disabled="!!categoriesError">
          <option value="">{{ fa ? 'همه دسته‌ها' : 'All categories' }}</option>
          <option v-for="item in categories" :key="item.slug" :value="item.slug">{{ fa ? item.name_fa : (item.name_en || item.name_fa) }}</option>
        </select>
      </div>
      <div class="dz-live-field">
        <label for="live-brand">{{ fa ? 'برند' : 'Brand' }}</label>
        <select id="live-brand" v-model="brandModel" :disabled="!!brandsError">
          <option value="">{{ fa ? 'همه برندها' : 'All brands' }}</option>
          <option v-for="item in brands" :key="item.slug" :value="item.slug">{{ item.name }}</option>
        </select>
      </div>
      <Button class="dz-live-reset" type="button" @click="clearFilters" variant="outline" size="sm">{{ fa ? 'پاک کردن فیلترها' : 'Clear filters' }}</Button>
    </div>
    <p v-if="categoriesError || brandsError" class="dz-live-hint" role="status">
      {{ fa ? 'برخی فیلترها در دسترس نیستند.' : 'Some filters are unavailable.' }}
    </p>
    <CommerceLoadingGrid v-if="status === 'pending' && !data" :count="8" />
    <div v-else-if="error" class="dz-live-empty" role="alert">
      <h2>{{ fa ? 'دریافت محصولات ناموفق بود' : 'Could not load the catalog' }}</h2>
      <p>{{ fa ? 'دریافت محصولات امکان‌پذیر نیست. لطفاً دوباره تلاش کنید.' : 'The product list is temporarily unavailable. Please try again.' }}</p>
      <Button type="button" class="dz-live-card-action" @click="refresh()" variant="primary" size="sm">{{ fa ? 'تلاش دوباره' : 'Try again' }}</Button>
    </div>
    <template v-else>
      <div class="dz-live-count" role="status">
        <span>{{ fa ? 'تعداد محصولات:' : 'Products:' }} <strong>{{ data?.pagination.total ?? 0 }}</strong></span>
        <span v-if="status === 'pending'">{{ fa ? 'در حال به‌روزرسانی...' : 'Updating...' }}</span>
      </div>
      <div v-if="data?.data.length" class="dz-live-grid" :aria-busy="status === 'pending'">
        <CommerceProductCard v-for="item in data.data" :key="item.id" :product="item" />
      </div>
      <div v-else-if="status !== 'pending'" class="dz-live-empty">
        <h2>{{ fa ? 'محصولی پیدا نشد' : 'No products found' }}</h2>
        <p>{{ fa ? 'برای نمایش محصول، آن را از پنل مدیریت در حالت فعال قرار بده یا فیلترها را تغییر بده.' : 'Publish an active product in admin or try different filters.' }}</p>
        <Button type="button" class="dz-live-card-action" @click="clearFilters" variant="primary" size="sm">{{ fa ? 'همه محصولات' : 'All products' }}</Button>
      </div>
      <nav v-if="data && data.pagination.totalPages > 1" class="dz-live-pagination" :aria-label="fa ? 'صفحه‌بندی محصولات' : 'Product pages'">
        <Button type="button" :disabled="page <= 1" @click="movePage(page - 1)" variant="outline" size="sm">{{ fa ? 'قبلی' : 'Previous' }}</Button>
        <span>{{ page }} / {{ data.pagination.totalPages }}</span>
        <Button type="button" :disabled="page >= data.pagination.totalPages" @click="movePage(page + 1)" variant="outline" size="sm">{{ fa ? 'بعدی' : 'Next' }}</Button>
      </nav>
    </template>
    <p class="dz-live-checkout-note">{{ fa ? 'ثبت سفارش و پرداخت آنلاین هنوز فعال نشده است.' : 'Checkout and online payment are not enabled yet.' }}</p>
  </section>
</template>
