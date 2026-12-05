<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'بازبینی کاتالوگ | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })
const api = useCommerceApi()
type Issue = 'all' | 'missing_photo' | 'missing_specs' | 'no_priced_stock' | 'curated_seed' | 'inactive'
interface CatalogRow {
  id: string
  slug: string
  title_fa: string
  title_en: string | null
  kind: string
  status: string
  image_url: string | null
  category_slug: string
  category_name: string
  category_active?: boolean
  brand_name: string | null
  missing_photo: boolean
  missing_specs: boolean
  has_priced_stock: boolean
  curated_seed: boolean
  variant_count: number
  active_variant_count: number
}
interface Summary {
  total_products: number
  active_products: number
  missing_photo: number
  missing_specs: number
  no_priced_stock: number
  curated_seed: number
  visual_catalog_candidates: number
  verified_for_public_sales: number
}
interface Response {
  data: CatalogRow[]
  summary: Summary
  pagination: { page: number; limit: number; total: number; totalPages: number }
}
const rows = ref<CatalogRow[]>([])
const summary = ref<Summary | null>(null)
const loading = ref(false)
const error = ref('')
const search = ref('')
const appliedSearch = ref('')
const filter = ref<Issue>('all')
const page = ref(1)
const total = ref(0)
const totalPages = ref(1)

const filters: { value: Issue; label: string }[] = [
  { value: 'all', label: 'همه محصولات' },
  { value: 'missing_photo', label: 'بدون تصویر اصلی' },
  { value: 'missing_specs', label: 'بدون مشخصات فنی' },
  { value: 'no_priced_stock', label: 'بدون SKU دارای قیمت و موجودی' },
  { value: 'curated_seed', label: 'کاتالوگ اولیه نیازمند تأیید' },
  { value: 'inactive', label: 'محصول یا دسته غیرفعال' },
]

const stats = computed(() => [
  { title: 'کل محصولات', count: summary.value?.total_products ?? '—', issue: 'all' as Issue },
  { title: 'تصویر اصلی ندارند', count: summary.value?.missing_photo ?? '—', issue: 'missing_photo' as Issue },
  { title: 'مشخصات ندارند', count: summary.value?.missing_specs ?? '—', issue: 'missing_specs' as Issue },
  { title: 'بدون قیمت و موجودی معتبر برای نمایش', count: summary.value?.no_priced_stock ?? '—', issue: 'no_priced_stock' as Issue },
  { title: 'از کاتالوگ آزمایشی', count: summary.value?.curated_seed ?? '—', issue: 'curated_seed' as Issue },
])
const rangeLabel = computed(() => total.value
  ? `${(page.value - 1) * 30 + 1} تا ${Math.min(page.value * 30, total.value)} از ${total.value}`
  : '۰ مورد')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.fetch<Response>(api.endpoint('/api/v1/admin/catalog-review'), {
      query: { q: appliedSearch.value, issue: filter.value, page: page.value, limit: 30 },
    })
    rows.value = response.data
    summary.value = response.summary
    total.value = response.pagination.total
    totalPages.value = Math.max(1, response.pagination.totalPages)
    if (page.value > totalPages.value) {
      page.value = totalPages.value
      await load()
    }
  } catch {
    rows.value = []
    error.value = 'گزارش کاتالوگ بارگذاری نشد. دسترسی مدیر یا اتصال دیتابیس را بررسی کن.'
  } finally {
    loading.value = false
  }
}
function apply() {
  if (loading.value) return
  appliedSearch.value = search.value.trim()
  page.value = 1
  void load()
}
function changeFilter(value: Issue) {
  if (loading.value) return
  filter.value = value
  page.value = 1
  void load()
}
function go(step: number) {
  if (loading.value) return
  page.value = Math.max(1, Math.min(totalPages.value, page.value + step))
  void load()
}
function reasons(row: CatalogRow): string[] {
  const issues: string[] = []
  if (row.missing_photo) issues.push('عکس اصلی ثبت نشده')
  if (row.missing_specs) issues.push('مشخصات فنی ناقص')
  if (!row.has_priced_stock) issues.push('قیمت مثبت و موجودی آزاد در یک مدل ثبت نشده')
  if (row.curated_seed) issues.push('قیمت و موجودی اولیه نیازمند تأیید واقعی')
  if (row.status !== 'active') issues.push('محصول منتشر نشده')
  if (row.category_active === false) issues.push('دسته‌بندی غیرفعال است')
  return issues
}
onMounted(() => { void load() })
</script>

<template>
  <AdminShell>
    <header class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">CATALOG / RELEASE REVIEW</p>
        <h1 class="dzadmin-heading">بازبینی کیفیت کاتالوگ</h1>
        <p class="dzadmin-description">کمبود عکس، مشخصات، قیمت و موجودی را مستقیماً از دیتابیس شناسایی کن. این صفحه فقط گزارش می‌گیرد و هیچ داده‌ای را تغییر نمی‌دهد.</p>
      </div>
      <div class="dzadmin-actions">
        <Button class="dzadmin-button" variant="ghost" size="sm" to="/admin/products">همه محصولات</Button>
        <Button class="dzadmin-button" variant="secondary" size="sm" type="button" :disabled="loading" @click="load">↻ تازه‌سازی</Button>
      </div>
    </header>

    <section class="dz-review-warning" aria-label="وضعیت فروش">
      <strong>فروش واقعی هنوز فعال نیست.</strong>
      قیمت‌های تقریبی و موجودی‌های ۲ یا ۳ عددی قبلی صرفاً نمایشی هستند. داشتن عکس، قیمت و موجودی به معنی تأیید تأمین‌کننده، اصالت، شرایط مجوز یا آمادگی ارسال نیست.
    </section>

    <div class="dz-review-stats">
      <button
        v-for="stat in stats" :key="stat.issue" type="button"
        class="dz-review-stat" :class="{ active: filter === stat.issue }"
        :aria-pressed="filter === stat.issue" :disabled="loading"
        @click="changeFilter(stat.issue)">
        <span>{{ stat.title }}</span>
        <strong>{{ stat.count }}</strong>
      </button>
    </div>

    <section class="dzadmin-card dz-review-section">
      <div class="dzadmin-section-head">
        <div>
          <p class="dzadmin-kicker">NEXT ACTIONS</p>
          <h2 style="margin:0">تکمیل مرحله‌ای اطلاعات</h2>
        </div>
        <div class="dzadmin-actions">
          <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/products/images">عکس‌های محصولات</Button>
          <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/products/bulk">قیمت و موجودی SKUها</Button>
        </div>
      </div>
      <p class="dzadmin-note">
        {{ summary?.visual_catalog_candidates ?? '—' }} محصول فقط از نظر «قیمت مثبت + موجودی آزاد + عکس ثبت‌شده» کاندید بررسی هستند؛
        <strong>هیچ محصولی در این گزارش برای فروش عمومی تأیید نشده است.</strong>
      </p>
      <form class="dz-review-filters" @submit.prevent="apply">
        <input v-model="search" class="dzadmin-search" type="search" placeholder="نام، برند یا آدرس محصول..." aria-label="جستجوی محصولات">
        <select :value="filter" :disabled="loading" aria-label="فیلتر نقص" @change="changeFilter(($event.target as HTMLSelectElement).value as Issue)">
          <option v-for="choice in filters" :key="choice.value" :value="choice.value">{{ choice.label }}</option>
        </select>
        <Button class="dzadmin-button" variant="primary" size="sm" type="submit" :disabled="loading">جستجو</Button>
      </form>
      <p v-if="error" class="dzadmin-notice" role="alert">{{ error }}</p>
      <p class="dzadmin-note" role="status" aria-live="polite">{{ loading ? 'در حال بررسی...' : rangeLabel }}</p>

      <div class="dz-review-grid">
        <article v-for="item in rows" :key="item.id" class="dz-review-item">
          <div class="dz-review-item-header">
            <div>
              <span class="dz-review-category">{{ item.category_name }}</span>
              <h3>{{ item.title_fa }}</h3>
              <small dir="ltr">{{ item.slug }}</small>
            </div>
            <span class="dz-review-status">{{ item.status === 'active' && item.category_active !== false ? 'فعال در کاتالوگ' : 'غیرفعال' }}</span>
          </div>
          <div class="dz-review-item-body">
            <p v-if="!reasons(item).length">اطلاعات پایه ثبت شده؛ همچنان نیازمند تأیید دستی برای فروش واقعی است.</p>
            <ul v-else>
              <li v-for="reason in reasons(item)" :key="reason">{{ reason }}</li>
            </ul>
            <p class="dzadmin-note">SKU: {{ item.active_variant_count }} فعال از {{ item.variant_count }} مدل</p>
            <Button class="dzadmin-button" variant="secondary" size="sm" :to="'/admin/products/' + item.id">ویرایش و تکمیل محصول</Button>
          </div>
        </article>
      </div>
      <p v-if="!loading && !rows.length && !error" class="dzadmin-empty">محصولی در این فیلتر پیدا نشد.</p>
      <div class="dzadmin-actions dz-review-pages">
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="loading || page <= 1" @click="go(-1)">صفحه قبل</Button>
        <span class="dzadmin-note">صفحه {{ page }} از {{ totalPages }}</span>
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="loading || page >= totalPages" @click="go(1)">صفحه بعد</Button>
      </div>
    </section>
  </AdminShell>
</template>

<style scoped>
.dz-review-warning{border:1px solid color-mix(in srgb, var(--color-primary) 35.69%, transparent);border-radius:15px;padding:16px 20px;background:color-mix(in srgb, var(--color-primary-shade-75) 10.59%, transparent);color:var(--color-primary-tint-75);line-height:2;margin:14px 0 26px;font-size:13px}
.dz-review-warning strong{color:var(--color-primary-tint-50)}
.dz-review-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:22px}
.dz-review-stat{min-width:0;display:grid;gap:12px;min-height:106px;text-align:start;padding:17px;border-radius:14px;border:1px solid var(--color-info-shade-30);background:linear-gradient(140deg,var(--color-info-shade-15),var(--color-surface));color:var(--color-muted);cursor:pointer;transition:border-color .18s,transform .18s}
.dz-review-stat:hover,.dz-review-stat.active{border-color:var(--color-info-tint-25);transform:translateY(-1px)}
.dz-review-stat:disabled{opacity:.75;cursor:default}
.dz-review-stat span{line-height:1.55;font-size:12px}
.dz-review-stat strong{font-size:25px;font-weight:800;color:var(--color-foreground)}
.dz-review-section{display:grid;gap:18px}
.dz-review-filters{display:flex;flex-wrap:wrap;gap:10px}
.dz-review-filters .dzadmin-search{flex:1 1 230px}
.dz-review-filters select{min-height:44px;max-width:260px;background:var(--color-surface);border:1px solid var(--color-info-shade-30);border-radius:10px;padding:10px;color:var(--color-foreground)}
.dz-review-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.dz-review-item{min-width:0;overflow:hidden;border-radius:14px;border:1px solid var(--color-info-shade-30);background:var(--color-surface)}
.dz-review-item-header{display:flex;justify-content:space-between;align-items:start;gap:12px;padding:18px 18px 13px}
.dz-review-item-header h3{font-size:16px;color:var(--color-foreground);margin:7px 0;line-height:1.5}
.dz-review-item-header small{display:block;font-size:11px;color:var(--color-info-shade-90);overflow-wrap:anywhere;text-align:start}
.dz-review-category{font-size:11px;color:var(--color-info-tint-50)}
.dz-review-status{flex-shrink:0;border-radius:20px;border:1px solid var(--color-info-shade-60);padding:4px 8px;font-size:10px;color:var(--color-info-tint-25)}
.dz-review-item-body{display:grid;gap:10px;padding:0 18px 18px}
.dz-review-item-body ul{margin:0;padding-inline-start:19px;color:var(--color-primary-tint-50);font-size:12px;line-height:2}
.dz-review-item-body p{font-size:12px;line-height:1.8;color:var(--color-muted)}
.dz-review-item-body .dzadmin-button{justify-self:start}
.dz-review-pages{justify-content:center}
@media(max-width:1200px){.dz-review-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:700px){.dz-review-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.dz-review-grid{grid-template-columns:1fr}.dz-review-filters select{max-width:none;flex:1 1 210px}}
@media(max-width:420px){.dz-review-stats{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.dz-review-stat{transition:none}}
</style>
