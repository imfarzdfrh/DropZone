<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'ویرایش گروهی موجودی | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })
const api = useCommerceApi()

interface SkuRecord {
  id: string
  revision: string
  sku: string
  variant_title: string
  product_id: string
  product_title: string
  product_slug: string
  image_url: string | null
  product_status: string
  category_name: string
  category_active: boolean
  is_active: boolean
  catalog_candidate: boolean
  price_toman: string
  sale_price_toman: string | null
  stock_on_hand: number
  stock_reserved: number
}
type EditableRow = SkuRecord & {
  originalPrice: string
  originalSale: string
  originalStock: number
  editPrice: string
  editSale: string
  editStock: number
}

const rows = ref<EditableRow[]>([])
const page = ref(1)
const total = ref(0)
const totalPages = ref(1)
const search = ref('')
const needsReview = ref(true)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const changed = (row: EditableRow) =>
  row.editPrice !== row.originalPrice ||
  row.editSale !== row.originalSale ||
  row.editStock !== row.originalStock
const edited = computed(() => rows.value.filter(changed))
const visibleFrom = computed(() => total.value ? (page.value - 1) * 50 + 1 : 0)
const visibleTo = computed(() => Math.min(total.value, page.value * 50))

function money(value: string) {
  if (!/^[0-9]+$/.test(value)) return '—'
  return new Intl.NumberFormat('fa-IR').format(BigInt(value)) + ' تومان'
}
function missingReasons(row: SkuRecord) {
  const issues: string[] = []
  if (!row.image_url) issues.push('بدون عکس ذخیره‌شده')
  if (row.price_toman === '0') issues.push('بدون قیمت')
  if (row.stock_on_hand <= row.stock_reserved) issues.push('بدون موجودی آزاد')
  if (row.product_status !== 'active' || !row.category_active || !row.is_active) issues.push('غیرفعال')
  return issues
}
function discardCheck() {
  return !edited.value.length || window.confirm('تغییرات ذخیره‌نشده وجود دارد. بدون ذخیره ادامه می‌دهی؟')
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const result = await api.fetch<{ data: SkuRecord[]; pagination: { total: number; totalPages: number } }>(
      api.endpoint('/api/v1/admin/variants/bulk'),
      { query: { q: search.value.trim(), needs_review: needsReview.value ? 'true' : 'false', page: page.value, limit: 50 } },
    )
    rows.value = result.data.map(row => ({
      ...row,
      originalPrice: row.price_toman,
      originalSale: row.sale_price_toman ?? '',
      originalStock: row.stock_on_hand,
      editPrice: row.price_toman,
      editSale: row.sale_price_toman ?? '',
      editStock: row.stock_on_hand,
    }))
    total.value = result.pagination.total
    totalPages.value = Math.max(1, result.pagination.totalPages)
    if (page.value > totalPages.value) {
      page.value = totalPages.value
      await load()
    }
  } catch {
    error.value = 'دریافت فهرست مدل‌ها ناموفق بود. اتصال ادمین را بررسی کن.'
  } finally {
    loading.value = false
  }
}
function applyFilters() {
  if (loading.value || saving.value || !discardCheck()) return
  page.value = 1
  notice.value = ''
  void load()
}
function refresh() {
  if (loading.value || saving.value || !discardCheck()) return
  notice.value = ''
  void load()
}
function changePage(delta: number) {
  if (loading.value || saving.value || !discardCheck()) return
  page.value = Math.max(1, Math.min(totalPages.value, page.value + delta))
  void load()
}
function undoEdits() {
  for (const row of rows.value) {
    row.editPrice = row.originalPrice
    row.editSale = row.originalSale
    row.editStock = row.originalStock
  }
  error.value = ''
}
async function saveBatch() {
  if (loading.value || saving.value || !edited.value.length) return
  error.value = ''
  notice.value = ''
  const changes = edited.value
  for (const row of changes) {
    if (!/^(0|[1-9][0-9]{0,12})$/.test(row.editPrice) ||
        (row.editSale !== '' && !/^(0|[1-9][0-9]{0,12})$/.test(row.editSale)) ||
        !Number.isInteger(row.editStock) || row.editStock < row.stock_reserved || row.editStock > 1_000_000) {
      error.value = 'قیمت یا موجودی نامعتبر است؛ موجودی نباید از تعداد رزروشده کمتر باشد.'
      return
    }
    if (row.editSale && BigInt(row.editSale) > BigInt(row.editPrice)) {
      error.value = 'قیمت تخفیف نمی‌تواند از قیمت اصلی بیشتر باشد.'
      return
    }
  }
  if (!window.confirm(`تغییر قیمت/موجودی ${changes.length} مدل در دیتابیس ذخیره شود؟ این عملیات فقط برای فهرست تغییرکرده است.`)) return
  saving.value = true
  try {
    const items = changes.map(row => ({
      id: row.id,
      revision: row.revision,
      ...(row.editPrice !== row.originalPrice ? { price_toman: row.editPrice } : {}),
      ...(row.editSale !== row.originalSale ? { sale_price_toman: row.editSale || null } : {}),
      ...(row.editStock !== row.originalStock ? { stock_on_hand: row.editStock } : {}),
    }))
    const result = await api.fetch<{ data: { updated: number } }>(api.endpoint('/api/v1/admin/variants/bulk'), {
      method: 'PATCH', body: { confirm: true, items },
    })
    await load()
    notice.value = `تغییرات ${result.data.updated} مدل با موفقیت ذخیره شد.`
  } catch (err: unknown) {
    const failure = err as { data?: { statusMessage?: string }; statusMessage?: string }
    error.value = failure.data?.statusMessage || failure.statusMessage ||
      'ذخیره انجام نشد. شاید اطلاعات هم‌زمان تغییر کرده باشد؛ پس از بررسی فهرست را به‌روزرسانی کن.'
  } finally {
    saving.value = false
  }
}
onMounted(() => { void load() })
onBeforeRouteLeave(() => {
  if (edited.value.length && !discardCheck()) return false
})
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">INVENTORY / BULK EDITOR</p>
        <h1 class="dzadmin-heading">ویرایش گروهی قیمت و موجودی</h1>
        <p class="dzadmin-description">
          مدل‌های واقعی PostgreSQL را دسته‌ای بررسی کن؛ هر قیمت و موجودی به‌صورت مستقل و فقط بعد از تأیید تو ذخیره می‌شود.
        </p>
      </div>
      <Button class="dzadmin-button" variant="ghost" size="sm" to="/admin/products">بازگشت به محصولات</Button>
    </div>

    <section class="dzadmin-card dz-bulk">
      <div class="dz-bulk-hint" role="note">
        <strong>قیمت یا موجودی خودکار تولید نمی‌شود.</strong>
        مقدار هر SKU را براساس تأمین‌کننده و موجودی واقعی وارد کن. تغییر تصاویر، مشخصات و انتشار در صفحه ویرایش تکی محصول انجام می‌شود.
      </div>
      <form class="dzadmin-toolbar dz-bulk-toolbar" @submit.prevent="applyFilters">
        <input v-model="search" class="dzadmin-search" type="search" placeholder="جستجوی SKU یا محصول..." aria-label="جستجوی SKU">
        <label class="dz-bulk-filter">
          <input v-model="needsReview" type="checkbox" @change="applyFilters">
          فقط نیازمند بررسی
        </label>
        <Button class="dzadmin-button" variant="secondary" size="sm" type="submit" :disabled="loading || saving">جستجو</Button>
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="loading || saving" @click="refresh">↻ تازه‌سازی</Button>
      </form>
      <p class="dzadmin-note" aria-live="polite">
        {{ loading ? 'در حال دریافت...' : `نمایش ${visibleFrom} تا ${visibleTo} از ${total} مدل (SKU)` }}
      </p>
      <p v-if="notice" class="dzadmin-success" role="status">{{ notice }}</p>
      <p v-if="error" class="dzadmin-notice" role="alert">{{ error }}</p>

      <div class="dzadmin-table-wrap">
        <table class="dzadmin-table dz-bulk-table">
          <thead>
            <tr>
              <th>محصول / SKU</th>
              <th>وضعیت واقعی</th>
              <th>قیمت اصلی (تومان)</th>
              <th>قیمت تخفیف (اختیاری)</th>
              <th>موجودی کل</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id" :class="{ 'dz-bulk-changed': changed(row) }">
              <td>
                <NuxtLink :to="'/admin/products/' + row.product_id" class="dz-bulk-title">{{ row.product_title }}</NuxtLink>
                <small class="dz-bulk-sub">{{ row.variant_title }}</small>
                <small class="dz-bulk-sku" dir="ltr">{{ row.sku }}</small>
              </td>
              <td>
                <span v-if="row.catalog_candidate" class="dzadmin-badge active">کاندید بررسی فروش</span>
                <span v-else class="dzadmin-badge draft">نیازمند بررسی</span>
                <small v-for="issue in missingReasons(row)" :key="issue" class="dz-bulk-sub">{{ issue }}</small>
              </td>
              <td>
                <input
                  v-model.trim="row.editPrice" class="dz-bulk-input" dir="ltr" inputmode="numeric"
                  :aria-label="'قیمت اصلی ' + row.sku" pattern="[0-9]+" :disabled="saving || loading">
                <small class="dz-bulk-sub">{{ money(row.originalPrice) }}</small>
              </td>
              <td>
                <input
                  v-model.trim="row.editSale" class="dz-bulk-input" dir="ltr" inputmode="numeric"
                  :aria-label="'قیمت تخفیف ' + row.sku" placeholder="بدون تخفیف" pattern="[0-9]*" :disabled="saving || loading">
                <small class="dz-bulk-sub">خالی یعنی بدون تخفیف</small>
              </td>
              <td>
                <input
                  v-model.number="row.editStock" class="dz-bulk-input dz-bulk-stock" type="number"
                  min="0" max="1000000" step="1" :aria-label="'موجودی ' + row.sku" :disabled="saving || loading">
                <small class="dz-bulk-sub">رزروشده: {{ row.stock_reserved }}</small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="!loading && !rows.length" class="dzadmin-empty">مدلی با این فیلتر پیدا نشد.</div>
      <div class="dz-bulk-actions">
        <p class="dzadmin-note">{{ edited.length }} تغییر ذخیره‌نشده در این صفحه</p>
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="!edited.length || saving" @click="undoEdits">لغو تغییرات</Button>
        <Button class="dzadmin-button" variant="primary" size="sm" type="button" :disabled="!edited.length || saving || loading" @click="saveBatch">
          {{ saving ? 'در حال ثبت...' : `تأیید و ذخیره ${edited.length} مدل` }}
        </Button>
      </div>
      <div class="dzadmin-actions dzadmin-pagination">
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="page <= 1 || loading || saving" @click="changePage(-1)">صفحه قبل</Button>
        <span class="dzadmin-note">صفحه {{ page }} از {{ totalPages }}</span>
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="page >= totalPages || loading || saving" @click="changePage(1)">صفحه بعد</Button>
      </div>
    </section>
  </AdminShell>
</template>

<style scoped>
.dz-bulk { display:grid;gap:18px }
.dz-bulk-hint { padding:14px 18px;border:1px solid color-mix(in srgb, var(--color-info-tint-50) 25.1%, transparent);border-radius:14px;background:color-mix(in srgb, var(--color-info-tint-50) 4.71%, transparent);color:var(--color-foreground);font-size:13px;line-height:1.9 }
.dz-bulk-hint strong { color:var(--color-info-tint-50) }
.dz-bulk-filter { display:flex;align-items:center;gap:8px;white-space:nowrap;color:var(--color-foreground);font-size:13px;cursor:pointer }
.dz-bulk-filter input { accent-color:var(--color-info-tint-50) }
.dz-bulk-table { min-width:980px }
.dz-bulk-table td { vertical-align:middle }
.dz-bulk-changed { background:color-mix(in srgb, var(--color-info-tint-50) 5.1%, transparent) }
.dz-bulk-title { color:var(--color-foreground);font-weight:800;text-decoration:none }
.dz-bulk-title:hover { color:var(--color-info-tint-50) }
.dz-bulk-sub,.dz-bulk-sku { display:block;margin-top:5px;color:var(--color-muted);font-size:11px;line-height:1.55 }
.dz-bulk-sku { text-align:right;direction:ltr;unicode-bidi:plaintext }
.dz-bulk-input { width:100%;min-width:130px;max-width:190px;padding:11px 12px;background:var(--color-primary-foreground);border:1px solid var(--color-info-shade-30);border-radius:10px;color:var(--color-white);font-size:13px;outline:none;transition:border-color .2s,box-shadow .2s }
.dz-bulk-input:focus { border-color:var(--color-info-tint-25);box-shadow:0 0 0 2px color-mix(in srgb, var(--color-info-tint-25) 13.73%, transparent) }
.dz-bulk-stock { min-width:85px;max-width:110px }
.dz-bulk-actions { display:flex;justify-content:flex-end;align-items:center;gap:12px;flex-wrap:wrap;position:sticky;bottom:10px;padding:12px 14px;border:1px solid var(--color-info-shade-30);border-radius:14px;background:color-mix(in srgb, var(--color-surface) 94.9%, transparent);backdrop-filter:blur(16px);z-index:5 }
.dz-bulk-actions .dzadmin-note { margin-inline-end:auto }
@media(max-width:650px) {
  .dz-bulk-toolbar { display:flex;flex-wrap:wrap }
  .dz-bulk-actions { bottom:0 }
  .dz-bulk-actions .dzadmin-note { width:100% }
}
</style>
