<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { productPhotoUrl } from '~/utils/curatedProductImages'
const api = useCommerceApi()
const shippingQuotesEnabled = String(useRuntimeConfig().public.shippingQuotesEnabled) === 'true'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'داشبورد مدیریت | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

interface Readiness {
  launch_ready: boolean
  checks: { key: string; label: string; ready: boolean }[]
  catalog: { active_categories: number; published_products: number; in_stock_products: number; priced_in_stock_products: number; unpriced_in_stock_products: number; catalog_candidates: number; products_without_cover: number }
  note: string
}
const readiness = ref<Readiness | null>(null)
const readinessError = ref('')
interface Stats {
  product_count: number; active_count: number; draft_count: number;
  category_count: number; brand_count: number; order_count: number; low_stock_count: number
}
const stats = ref<Stats | null>(null)
const error = ref('')
interface DashboardProduct { id: string; slug: string; title_fa: string; image_url: string | null; status: string; available_units: number }
const recentProducts = ref<DashboardProduct[]>([])
const productsError = ref('')
const brokenImages = ref<Record<string, boolean>>({})
function previewImage(product: DashboardProduct) {
  return api.mediaUrl(productPhotoUrl(product.slug, product.image_url))
}
const entries = computed(() => [
  { label: 'کل محصولات', value: stats.value?.product_count ?? '—', note: 'ثبت‌شده در دیتابیس' },
  { label: 'محصولات فعال', value: stats.value?.active_count ?? '—', note: 'قابل نمایش برای مشتری' },
  { label: 'در انتظار انتشار', value: stats.value?.draft_count ?? '—', note: 'محصولات پیش‌نویس' },
  { label: 'موجودی رو به اتمام', value: stats.value?.low_stock_count ?? '—', note: 'SKU با موجودی ۳ یا کمتر' },
])

onMounted(async () => {
  await Promise.all([
    api.fetch<{ data: Stats }>(api.endpoint('/api/v1/admin/overview'))
      .then((response) => { stats.value = response.data })
      .catch(() => { error.value = 'دریافت آمار فروشگاه ناموفق بود. اتصال دیتابیس را بررسی کنید.' }),
    api.fetch<{ data: Readiness }>(api.endpoint('/api/v1/admin/readiness'))
      .then((response) => { readiness.value = response.data })
      .catch(() => { readinessError.value = 'وضعیت آمادگی انتشار در دسترس نیست.' }),
    api.fetch<{ data: DashboardProduct[] }>(api.endpoint('/api/v1/admin/products'), { query: { page: 1, limit: 8 } })
      .then((response) => { recentProducts.value = response.data })
      .catch(() => { productsError.value = 'پیش‌نمایش محصولات بارگذاری نشد؛ فهرست محصولات را بررسی کن.' }),
  ])
})
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">STORE OVERVIEW / 01</p>
        <h1 class="dzadmin-heading">داشبورد مدیریت</h1>
        <p class="dzadmin-description">از اینجا وضعیت کاتالوگ واقعی DROPZONE رو ببین و فروشگاهت رو مدیریت کن.</p>
      </div>
      <Button class="dzadmin-button" variant="primary" size="sm" to="/admin/products/new">＋ افزودن محصول</Button>
    </div>
    <div v-if="error" class="dzadmin-notice" role="alert">{{ error }}</div>
    <div class="dzadmin-grid">
      <div v-for="entry in entries" :key="entry.label" class="dzadmin-stat">
        <span>{{ entry.label }}</span>
        <div class="dzadmin-stat-value">{{ entry.value }}</div>
        <small>{{ entry.note }}</small>
      </div>
    </div>
    <div class="dzadmin-spacer" />
    <section class="dzadmin-card dzlaunch-card" aria-labelledby="dzlaunch-heading">
      <p class="dzadmin-kicker">RELEASE READINESS</p>
      <h2 id="dzlaunch-heading">آمادگی برای شروع فروش واقعی</h2>
      <p class="dzadmin-description">تا تکمیل امنیت حساب، ثبت سفارش، پرداخت و تحویل، فروش واقعی فعال نیست.</p>
      <p v-if="readinessError" class="dzadmin-notice" role="alert">{{ readinessError }}</p>
      <template v-if="readiness">
        <strong class="dzlaunch-status" :class="{ ready: readiness.launch_ready }">
          {{ readiness.launch_ready ? 'بررسی‌های اولیه تکمیل شده‌اند؛ تأیید عملیاتی همچنان لازم است' : 'فروشگاه هنوز آماده دریافت سفارش و پرداخت نیست' }}
        </strong>
        <ul class="dzlaunch-list">
          <li v-for="check in readiness.checks" :key="check.key">
            <span :class="check.ready ? 'dzlaunch-ok' : 'dzlaunch-pending'" aria-hidden="true">{{ check.ready ? '✓' : '○' }}</span>
            {{ check.label }}
          </li>
        </ul>
        <p class="dzadmin-description">
          دسته‌های فعال: {{ readiness.catalog.active_categories }} /
          محصولات فعال: {{ readiness.catalog.published_products }} /
          دارای موجودی: {{ readiness.catalog.in_stock_products }} /
          دارای موجودی و قیمت مثبت: {{ readiness.catalog.priced_in_stock_products }} /
          دارای موجودی ولی قیمت صفر: {{ readiness.catalog.unpriced_in_stock_products }} /
          بدون تصویر اصلی: {{ readiness.catalog.products_without_cover }}
        </p>
        <p class="dzadmin-note">
          کاندیدهای بررسی برای فروش (قیمت مثبت + موجودی + تصویر اصلی): <strong>{{ readiness.catalog.catalog_candidates }}</strong>.
          این عدد به معنی تأیید صحت قیمت، مجوز تصویر یا فعال‌بودن پرداخت نیست.
          برای تکمیل اطلاعات، <NuxtLink to="/admin/products">مدیریت محصولات</NuxtLink> را باز کن.
        </p>
        <p class="dzadmin-note">{{ readiness.note }}</p>
      </template>
    </section>
    <div class="dzadmin-spacer" />
    <section class="dzadmin-card">
      <div class="dzadmin-section-head">
        <div>
          <p class="dzadmin-kicker">CATALOG PREVIEW</p>
          <h2 style="margin:0">آخرین محصولات ثبت‌شده</h2>
        </div>
        <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/products">مشاهده و ویرایش همه محصولات</Button>
      </div>
      <p v-if="productsError" class="dzadmin-notice" role="alert">{{ productsError }}</p>
      <div v-if="recentProducts.length" class="dzadmin-table-wrap">
        <table class="dzadmin-table">
          <thead><tr><th>محصول</th><th>وضعیت</th><th>موجودی</th><th>ویرایش</th></tr></thead>
          <tbody>
            <tr v-for="p in recentProducts" :key="p.id">
              <td>
                <div class="dzadmin-product">
                  <NuxtLink class="dzadmin-product-thumb" :to="'/admin/products/' + p.id">
                    <img v-if="previewImage(p) && !brokenImages[p.id]" :src="previewImage(p)" :alt="p.title_fa" loading="lazy" @error="brokenImages[p.id] = true">
                    <span v-else>بدون عکس</span>
                  </NuxtLink>
                  <div><strong>{{ p.title_fa }}</strong><small>{{ p.slug }}</small></div>
                </div>
              </td>
              <td><span class="dzadmin-badge" :class="p.status">{{ p.status === 'active' ? 'فعال' : p.status === 'draft' ? 'پیش‌نویس' : 'آرشیو' }}</span></td>
              <td>{{ p.available_units ? p.available_units + ' عدد' : 'ناموجود' }}</td>
              <td><Button class="dzadmin-button" variant="secondary" size="sm" :to="'/admin/products/' + p.id">ویرایش / عکس</Button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else-if="!productsError" class="dzadmin-note">برای دیدن همه محصولات ثبت‌شده به صفحه مدیریت محصولات برو.</p>
    </section>
    <div class="dzadmin-spacer" />
    <div class="dzadmin-split">
      <section class="dzadmin-card">
        <p class="dzadmin-kicker">QUICK ACTIONS</p>
        <h2>مدیریت روزمره فروشگاه</h2>
        <p class="dzadmin-description">اول برند و دسته‌بندی رو بساز، سپس محصول و موجودی رو تعریف کن.</p>
        <div class="dzadmin-spacer" />
        <div class="dzadmin-actions">
          <Button class="dzadmin-button" variant="primary" size="sm" to="/admin/products/new">محصول جدید</Button>
          <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/products">مدیریت محصولات</Button>
          <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/catalog-review">بازبینی نقص‌های کاتالوگ</Button>
          <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/orders">مشاهده سفارش‌ها (فقط خواندنی)</Button>
          <Button v-if="shippingQuotesEnabled" class="dzadmin-button" variant="secondary" size="sm" to="/admin/shipping">استعلام هزینه ارسال</Button>
          <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/catalog">برندها و دسته‌ها</Button>
        </div>
      </section>
      <section class="dzadmin-card">
        <p class="dzadmin-kicker">SYSTEM STATUS</p>
        <h2>اطلاعات کاتالوگ</h2>
        <p class="dzadmin-description">برندهای ثبت‌شده: <strong>{{ stats?.brand_count ?? '—' }}</strong></p>
        <p class="dzadmin-description">دسته‌بندی‌های ثبت‌شده: <strong>{{ stats?.category_count ?? '—' }}</strong></p>
        <p class="dzadmin-description">سفارش‌های ثبت‌شده: <strong>{{ stats?.order_count ?? '—' }}</strong></p>
        <p class="dzadmin-note">ثبت سفارش و اتصال درگاه هنوز فعال نشده‌اند. این اعداد مستقیم از دیتابیس می‌آیند.</p>
      </section>
    </div>
  </AdminShell>
</template>

<style scoped>
.dzlaunch-card { margin-block: 4px; }
.dzlaunch-status { display: block; color: var(--color-primary-tint-75); margin-block: 18px 14px; }
.dzlaunch-status.ready { color: var(--color-success-tint-75); }
.dzlaunch-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 16px 24px; padding: 0; margin: 12px 0 20px; list-style: none; }
.dzlaunch-list li { display: flex; gap: 10px; align-items: center; font-size: 14px; line-height: 1.7; }
.dzlaunch-ok { color: var(--color-success-tint-50); font-weight: 800; }
.dzlaunch-pending { color: var(--color-primary-tint-25); font-weight: 800; }
</style>
