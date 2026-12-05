<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { productPhotoUrl, curatedPhoto } from '~/utils/curatedProductImages'
const api = useCommerceApi()

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'مدیریت محصولات | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

interface ProductRow {
  id: string
  title_fa: string
  title_en: string | null
  slug: string
  image_url: string | null
  status: 'draft' | 'active' | 'archived'
  category_slug: string
  category_name_fa: string
  brand_name: string | null
  starting_price_toman: string | null
  available_units: number
  variant_count: number
  catalog_candidate: boolean
}
interface Category { slug: string; name_fa: string }
const products = ref<ProductRow[]>([])
const categories = ref<Category[]>([])
const page = ref(1)
const limit = ref(20)
const totalPages = ref(1)
const total = ref(0)
const q = ref('')
const status = ref('')
const category = ref('')
const loading = ref(false)
const error = ref('')
const imageFailures = ref<Record<string, boolean>>({})
const first = computed(() => total.value ? (page.value - 1) * limit.value + 1 : 0)
const last = computed(() => Math.min(total.value, page.value * limit.value))
function toman(amount: string | null) {
  return !amount || amount === '0' ? 'قیمت ثبت نشده' : new Intl.NumberFormat('fa-IR').format(BigInt(amount)) + ' تومان'
}
function imageOf(p: ProductRow) {
  return api.mediaUrl(productPhotoUrl(p.slug, p.image_url))
}
function applyFilter() { page.value = 1; void load() }
function goPage(delta: number) {
  if (loading.value) return
  page.value = Math.max(1, Math.min(totalPages.value, page.value + delta))
  void load()
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const result = await api.fetch<{ data: ProductRow[]; pagination: { total: number; totalPages: number } }>(
      api.endpoint('/api/v1/admin/products'),
      { query: { q: q.value.trim(), status: status.value, category: category.value, page: page.value, limit: limit.value } },
    )
    products.value = result.data
    total.value = result.pagination.total
    totalPages.value = Math.max(1, result.pagination.totalPages)
    imageFailures.value = {}
    if (page.value > totalPages.value) {
      page.value = totalPages.value
      await load()
    }
  } catch {
    error.value = 'لیست محصولات دریافت نشد؛ اتصال پنل و دیتابیس را بررسی کن.'
  } finally { loading.value = false }
}
onMounted(() => {
  void load()
  void api.fetch<{ data: Category[] }>(api.endpoint('/api/v1/categories'))
    .then(result => { categories.value = result.data })
    .catch(() => { /* Category filtering remains optional. */ })
})
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">INVENTORY MANAGEMENT / 02</p>
        <h1 class="dzadmin-heading">تمام محصولات فروشگاه</h1>
        <p class="dzadmin-description">کاتالوگ واقعی دیتابیس؛ از همین فهرست هر محصول را ویرایش کن، تصویر آپلود کن و قیمت یا موجودی را تغییر بده.</p>
      </div>
      <div class="dzadmin-actions"><Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/products/bulk">ویرایش گروهی قیمت و موجودی</Button><Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/products/images">تکمیل گروهی تصاویر</Button><Button class="dzadmin-button" variant="primary" size="sm" to="/admin/products/new">＋ محصول جدید</Button></div>
    </div>
    <section class="dzadmin-card">
      <form class="dzadmin-toolbar" @submit.prevent="applyFilter">
        <input v-model="q" class="dzadmin-search" type="search" placeholder="جستجوی محصول، برند یا SKU..." aria-label="جستجوی محصولات">
        <select v-model="category" aria-label="دسته‌بندی محصولات" @change="applyFilter">
          <option value="">همه دسته‌ها</option>
          <option v-for="item in categories" :key="item.slug" :value="item.slug">{{ item.name_fa }}</option>
        </select>
        <select v-model="status" aria-label="فیلتر وضعیت محصول" @change="applyFilter">
          <option value="">همه وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="draft">پیش‌نویس</option>
          <option value="archived">آرشیو</option>
        </select>
        <select v-model.number="limit" aria-label="تعداد محصولات در صفحه" @change="applyFilter">
          <option :value="20">۲۰ محصول</option>
          <option :value="50">۵۰ محصول</option>
        </select>
        <Button class="dzadmin-button" variant="secondary" size="sm" type="submit" :disabled="loading">جستجو</Button>
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="loading" @click="load">↻ به‌روزرسانی</Button>
      </form>
      <p class="dzadmin-note" aria-live="polite">{{ loading ? 'در حال بارگذاری…' : 'نمایش ' + first + ' تا ' + last + ' از ' + total + ' محصول ثبت‌شده' }}</p>
      <div v-if="error" class="dzadmin-notice" role="alert">{{ error }}</div>
      <div class="dzadmin-table-wrap">
        <table class="dzadmin-table">
          <thead><tr><th>محصول</th><th>دسته / برند</th><th>قیمت شروع</th><th>موجودی</th><th>وضعیت</th><th>عملیات</th></tr></thead>
          <tbody>
            <tr v-for="p in products" :key="p.id">
              <td>
                <div class="dzadmin-product">
                  <NuxtLink class="dzadmin-product-thumb" :to="'/admin/products/' + p.id" :aria-label="'ویرایش ' + p.title_fa">
                    <img v-if="imageOf(p) && !imageFailures[p.id]" :src="imageOf(p)" :alt="p.title_fa" loading="lazy" @error="imageFailures[p.id] = true">
                    <span v-else>بدون عکس</span>
                  </NuxtLink>
                  <div>
                    <strong>{{ p.title_fa }}</strong>
                    <small>{{ p.slug }}</small>
                    <small v-if="!p.image_url && curatedPhoto(p.slug)">عکس پیشنهادی؛ هنوز در دیتابیس ذخیره نشده</small>
                  </div>
                </div>
              </td>
              <td>{{ p.category_name_fa }}<div class="dzadmin-note">{{ p.brand_name || 'بدون برند' }}</div></td>
              <td>{{ toman(p.starting_price_toman) }}</td>
              <td><span :class="{ 'dzadmin-no-stock': p.available_units === 0 }">{{ p.available_units ? p.available_units + ' عدد' : 'ناموجود' }}</span><small class="dzadmin-note"> ({{ p.variant_count }} SKU)</small></td>
              <td>
                <span class="dzadmin-badge" :class="p.status">{{ p.status === 'active' ? 'فعال' : p.status === 'draft' ? 'پیش‌نویس' : 'آرشیو' }}</span>
                <small class="dzadmin-note" style="display:block;margin-top:6px">
                  {{ p.catalog_candidate ? 'کاندید بررسی فروش' : 'قیمت، موجودی، تصویر یا وضعیت نیازمند بررسی' }}
                </small>
              </td>
              <td class="dzadmin-row-actions">
                <Button class="dzadmin-button" variant="secondary" size="sm" :to="'/admin/products/' + p.id">ویرایش / عکس</Button>
                <NuxtLink v-if="p.status === 'active'" :to="'/products/' + p.slug" target="_blank" aria-label="مشاهده در فروشگاه">مشاهده ↗</NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="!loading && !products.length" class="dzadmin-empty">محصولی با فیلتر انتخابی پیدا نشد. برای دیدن همه کالاها فیلترها را پاک کن.</div>
      <div class="dzadmin-actions dzadmin-pagination">
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="loading || page <= 1" @click="goPage(-1)">صفحه قبل</Button>
        <span class="dzadmin-note">صفحه {{ page }} از {{ totalPages }}</span>
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="loading || page >= totalPages" @click="goPage(1)">صفحه بعد</Button>
      </div>
    </section>
  </AdminShell>
</template>
