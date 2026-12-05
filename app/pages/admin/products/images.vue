<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { curatedPhoto } from '~/utils/curatedProductImages'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'تکمیل تصاویر محصولات | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })
const api = useCommerceApi()

interface ProductRow {
  id: string
  slug: string
  title_fa: string
  title_en: string | null
  image_url: string | null
  category_slug: string
  category_name_fa: string
  brand_name: string | null
  status: string
}
const products = ref<ProductRow[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const search = ref('')
const onlyMissing = ref(true)
const selectedUrls = reactive<Record<string, string>>({})
const uploadedFiles = reactive<Record<string, File | undefined>>({})
const filePreviews = reactive<Record<string, string>>({})
const loadedImages = reactive<Record<string, boolean>>({})
const failedImages = reactive<Record<string, boolean>>({})
const ignoredFiles = ref<string[]>([])
const fileInput = ref<HTMLInputElement | null>(null)

const shown = computed(() => products.value.filter(p =>
  (!onlyMissing.value || !p.image_url) &&
  (!search.value.trim() || [p.slug, p.title_fa, p.title_en || '', p.brand_name || '']
    .some(value => value.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase()))),
))
const missingCount = computed(() => products.value.filter(p => !p.image_url).length)
const selected = computed(() => products.value.filter(p =>
  !p.image_url && (Boolean(selectedUrls[p.id]) || Boolean(uploadedFiles[p.id]))))
const licensed = (slug: string) => {
  const suggestion = curatedPhoto(slug)
  return suggestion?.provider === 'Wikimedia Commons' &&
    /^https:\/\/creativecommons\.org\/(licenses|publicdomain)\//.test(suggestion.licenseUrl)
    ? suggestion : undefined
}
const hasSuggestion = (p: ProductRow) => {
  const image = licensed(p.slug)
  return Boolean(image && loadedImages[p.id] && !failedImages[p.id])
}
function clearFile(id: string) {
  if (filePreviews[id]) URL.revokeObjectURL(filePreviews[id])
  filePreviews[id] = ''
  uploadedFiles[id] = undefined
}
function chooseSuggestion(p: ProductRow) {
  if (saving.value || p.image_url || !hasSuggestion(p)) return
  clearFile(p.id)
  const photo = licensed(p.slug)
  if (photo) selectedUrls[p.id] = photo.url
}
function clearSelection(id: string) {
  if (saving.value) return
  selectedUrls[id] = ''
  clearFile(id)
}
function selectAllCurated() {
  if (saving.value) return
  for (const p of shown.value) {
    if (!p.image_url && !uploadedFiles[p.id] && hasSuggestion(p)) {
      const photo = licensed(p.slug)
      if (photo) selectedUrls[p.id] = photo.url
    }
  }
}
function unselectAll() {
  if (saving.value) return
  for (const p of products.value) clearSelection(p.id)
  ignoredFiles.value = []
}
async function load() {
  if (saving.value) return
  loading.value = true
  error.value = ''
  try {
    const first = await api.fetch<{ data: ProductRow[]; pagination: { totalPages: number } }>(
      api.endpoint('/api/v1/admin/products'), { query: { page: 1, limit: 50 } },
    )
    const all = [...first.data]
    for (let page = 2; page <= first.pagination.totalPages; page++) {
      const next = await api.fetch<{ data: ProductRow[] }>(
        api.endpoint('/api/v1/admin/products'), { query: { page, limit: 50 } },
      )
      all.push(...next.data)
    }
    products.value = all
    for (const p of all) if (p.image_url) clearSelection(p.id)
  } catch {
    error.value = 'فهرست محصولات بارگذاری نشد. اتصال ادمین و دیتابیس را بررسی کن.'
  } finally {
    loading.value = false
  }
}
function onFiles(event: Event) {
  if (saving.value || loading.value) return
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  const bySlug = new Map(products.value.map(p => [p.slug, p]))
  const ignored: string[] = []
  for (const file of files) {
    const slug = file.name.replace(/\.(?:jpg|jpeg|png|webp)$/i, '')
    const product = bySlug.get(slug)
    if (!product || product.image_url || !/\.(?:jpg|jpeg|png|webp)$/i.test(file.name) ||
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size === 0 || file.size > 3 * 1024 * 1024) {
      ignored.push(file.name)
      continue
    }
    if (uploadedFiles[product.id] || selectedUrls[product.id]) {
      ignored.push(file.name + ' (چند تصویر برای یک محصول؛ فعلاً یک تصویر اصلی انتخاب کن)')
      continue
    }
    clearFile(product.id)
    uploadedFiles[product.id] = file
    filePreviews[product.id] = URL.createObjectURL(file)
    selectedUrls[product.id] = ''
  }
  ignoredFiles.value = ignored
  notice.value = files.length - ignored.length + ' فایل با نام دقیق محصول آماده ثبت شد.'
}
async function submit() {
  if (saving.value || loading.value || !selected.value.length) return
  error.value = ''
  notice.value = ''
  const chosen = selected.value
  if (chosen.length > 40) {
    error.value = 'حداکثر ۴۰ محصول در هر ثبت مجاز است. تعدادی از انتخاب‌ها را حذف کن.'
    return
  }
  if (!window.confirm(`تصویر اصلی ${chosen.length} محصول در دیتابیس ثبت شود؟ تصاویر قبلی هرگز جایگزین نمی‌شوند.`)) return
  saving.value = true
  try {
    const items: { product_id: string; url: string }[] = []
    for (const p of chosen) {
      let url = selectedUrls[p.id]
      const file = uploadedFiles[p.id]
      if (file) {
        const form = new FormData()
        form.append('file', file)
        const response = await api.fetch<{ data: { url: string } }>(
          api.endpoint('/api/v1/admin/media'), { method: 'POST', body: form },
        )
        url = response.data.url
      }
      if (!url) throw new Error('Upload returned no URL')
      items.push({ product_id: p.id, url })
    }
    const response = await api.fetch<{ data: { updated: number } }>(
      api.endpoint('/api/v1/admin/products/images/bulk'), {
        method: 'PATCH',
        body: { confirm: true, items },
      },
    )
    for (const p of chosen) clearSelection(p.id)
    await load()
    notice.value = `${response.data.updated} تصویر اصلی ذخیره شد. محصولات دارای تصویر قبلی تغییر نکردند.`
  } catch (err: unknown) {
    const detail = err as { data?: { statusMessage?: string }; statusMessage?: string }
    error.value = detail.data?.statusMessage || detail.statusMessage ||
      'ثبت تصاویر ناموفق بود. فایل‌ها و وضعیت محصولات را بررسی کن.'
    // Failed uploads may have created unused media files, but no product is overwritten.
  } finally {
    saving.value = false
  }
}
onMounted(() => { void load() })
onBeforeUnmount(() => {
  for (const url of Object.values(filePreviews)) URL.revokeObjectURL(url)
})
onBeforeRouteLeave(() => {
  if (selected.value.length && !window.confirm('تصاویر انتخابی هنوز ذخیره نشده‌اند. از صفحه خارج می‌شوی؟')) return false
})
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">PRODUCT MEDIA / BULK REVIEW</p>
        <h1 class="dzadmin-heading">تکمیل تصاویر محصولات</h1>
        <p class="dzadmin-description">انتخاب عکس معتبر همان مدل یا بارگذاری گروهی عکس‌های نام‌گذاری‌شده؛ بدون حذف یا جایگزینی تصاویر قبلی.</p>
      </div>
      <Button to="/admin/products" class="dzadmin-button" variant="ghost" size="sm">بازگشت به محصولات</Button>
    </div>
    <section class="dzadmin-card dz-media-bulk">
      <div class="dz-media-bulk-summary">
        <span>کل محصولات: <strong>{{ products.length }}</strong></span>
        <span>بدون تصویر ذخیره‌شده: <strong>{{ missingCount }}</strong></span>
        <span>آماده ثبت: <strong>{{ selected.length }}</strong></span>
      </div>
      <div class="dz-media-bulk-explainer">
        <strong>تصاویر پیشنهادی فقط منابع Commons با مجوز مشخص هستند.</strong>
        تطابق نام و اصالت عکس را در پیش‌نمایش بررسی کن و بعد انتخاب کن. تصاویر تولیدکننده بدون مجوز بازاستفاده در این ثبت گروهی پذیرفته نمی‌شوند.
        برای محصولات باقی‌مانده، عکس اصلی هر محصول را با نام دقیق slug ذخیره و گروهی آپلود کن.
      </div>
      <form class="dzadmin-toolbar" @submit.prevent>
        <input v-model="search" type="search" class="dzadmin-search" placeholder="جستجوی محصول، برند یا slug..." aria-label="جستجوی محصول">
        <label class="dz-media-bulk-checkbox"><input v-model="onlyMissing" type="checkbox"> فقط بدون عکس</label>
        <Button class="dzadmin-button" variant="secondary" size="sm" type="button" :disabled="saving || loading" @click="selectAllCurated">انتخاب تصاویر معتبر موجود</Button>
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="saving || loading" @click="load">↻ بازخوانی</Button>
      </form>
      <div class="dz-media-bulk-upload">
        <div>
          <strong>آپلود دسته‌جمعی از کامپیوتر</strong>
          <p class="dzadmin-note">مثلاً فایل <code>sony-playstation-5-pro.webp</code> به محصولی با همین آدرس متصل می‌شود. فقط یک عکس اصلی در هر مرحله؛ برای گالری چندعکسه از ویرایش تکی استفاده کن.</p>
        </div>
        <Button class="dzadmin-button" variant="secondary" size="sm" type="button" :disabled="saving || loading" @click="fileInput?.click()">انتخاب فایل‌های تصویر</Button>
        <input ref="fileInput" class="dz-media-bulk-hidden" type="file" multiple accept="image/jpeg,image/png,image/webp" @change="onFiles">
      </div>
      <p v-if="ignoredFiles.length" class="dzadmin-notice" role="alert">فایل‌های ردشده (نام نامعتبر، فایل تکراری، محصول دارای عکس یا حجم بیشتر از ۳ مگابایت): {{ ignoredFiles.slice(0, 12).join('، ') }}{{ ignoredFiles.length > 12 ? ' و ...' : '' }}</p>
      <p v-if="error" class="dzadmin-notice" role="alert">{{ error }}</p>
      <p v-if="notice" class="dzadmin-success" role="status">{{ notice }}</p>
      <p class="dzadmin-note">{{ loading ? 'در حال دریافت محصولات...' : shown.length + ' محصول با فیلتر انتخابی' }}</p>
      <div class="dz-media-bulk-grid">
        <article v-for="p in shown" :key="p.id" class="dz-media-bulk-item" :class="{ selected: selectedUrls[p.id] || uploadedFiles[p.id] }">
          <div class="dz-media-bulk-photo">
            <img v-if="filePreviews[p.id]" :src="filePreviews[p.id]" :alt="p.title_fa">
            <img v-else-if="p.image_url" :src="api.mediaUrl(p.image_url)" :alt="p.title_fa" loading="lazy">
            <img
              v-else-if="licensed(p.slug) && !failedImages[p.id]" :src="licensed(p.slug)!.url" :alt="p.title_fa"
              loading="lazy" @load="loadedImages[p.id] = true" @error="failedImages[p.id] = true">
            <span v-else>عکس اصلی هنوز موجود نیست</span>
            <span class="dz-media-bulk-status">{{ p.image_url ? 'ذخیره‌شده' : uploadedFiles[p.id] ? 'فایل انتخاب‌شده' : selectedUrls[p.id] ? 'آماده ذخیره' : 'در انتظار تصویر' }}</span>
          </div>
          <div class="dz-media-bulk-info">
            <h3>{{ p.title_fa }}</h3>
            <small dir="ltr">{{ p.slug }}</small>
            <p>{{ p.brand_name || p.category_name_fa }}</p>
            <template v-if="!p.image_url && licensed(p.slug)">
              <p class="dz-media-bulk-credit">عکس پیشنهادی: {{ licensed(p.slug)!.author }} — {{ licensed(p.slug)!.license }}</p>
              <a :href="licensed(p.slug)!.source" target="_blank" rel="noopener noreferrer">منبع و مشخصات مجوز</a>
            </template>
            <div class="dz-media-bulk-actions">
              <Button
                v-if="!p.image_url && !selectedUrls[p.id] && !uploadedFiles[p.id] && licensed(p.slug)"
                class="dzadmin-button" variant="secondary" size="sm" type="button" :disabled="saving || !hasSuggestion(p)" @click="chooseSuggestion(p)">
                {{ failedImages[p.id] ? 'پیش‌نمایش در دسترس نیست' : 'انتخاب عکس این مدل' }}
              </Button>
              <Button
                v-if="!p.image_url && (selectedUrls[p.id] || uploadedFiles[p.id])"
                class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="saving" @click="clearSelection(p.id)">لغو انتخاب</Button>
              <Button class="dzadmin-button" variant="ghost" size="sm" :to="'/admin/products/' + p.id">ویرایش گالری</Button>
            </div>
            <a
              v-if="!p.image_url" :href="'https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=' + encodeURIComponent(p.title_en || p.slug.replaceAll('-', ' '))"
              target="_blank" rel="noopener noreferrer">جستجوی عکس آزاد همین مدل در Commons</a>
          </div>
        </article>
      </div>
      <div v-if="!loading && !shown.length" class="dzadmin-empty">محصولی با این فیلتر پیدا نشد.</div>
      <div class="dz-media-bulk-footer">
        <span>{{ selected.length }} محصول آماده ثبت است؛ حداکثر ۴۰ تصویر در هر مرحله.</span>
        <Button class="dzadmin-button" variant="ghost" size="sm" type="button" :disabled="saving || !selected.length" @click="unselectAll">لغو همه</Button>
        <Button class="dzadmin-button" variant="primary" size="sm" type="button" :disabled="saving || loading || !selected.length || selected.length > 40" @click="submit">
          {{ saving ? 'در حال ارسال و ذخیره...' : 'تأیید و ذخیره ' + selected.length + ' تصویر' }}
        </Button>
      </div>
    </section>
  </AdminShell>
</template>

<style scoped>
.dz-media-bulk { display:grid;gap:18px }
.dz-media-bulk-summary { display:flex;gap:12px;flex-wrap:wrap }
.dz-media-bulk-summary span { padding:10px 16px;border:1px solid var(--color-info-shade-30);border-radius:12px;background:var(--color-surface);color:var(--color-muted);font-size:13px }
.dz-media-bulk-summary strong { color:var(--color-info-tint-50) }
.dz-media-bulk-explainer { padding:16px;border:1px solid color-mix(in srgb, var(--color-info-shade-75) 33.33%, transparent);border-radius:13px;background:color-mix(in srgb, var(--color-info-tint-25) 5.1%, transparent);color:var(--color-foreground);line-height:1.9;font-size:13px }
.dz-media-bulk-explainer strong { color:var(--color-info-tint-50) }
.dz-media-bulk-checkbox { color:var(--color-foreground);display:flex;gap:8px;align-items:center;white-space:nowrap;font-size:13px }
.dz-media-bulk-checkbox input { accent-color:var(--color-info-tint-25) }
.dz-media-bulk-upload { display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;padding:17px;border:1px dashed var(--color-info-shade-45);border-radius:14px;background:var(--color-surface) }
.dz-media-bulk-upload > div { max-width:670px }
.dz-media-bulk-upload p { margin:6px 0 0;line-height:1.8 }
.dz-media-bulk-hidden { display:none }
.dz-media-bulk-grid { display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px }
.dz-media-bulk-item { overflow:hidden;border:1px solid var(--color-info-shade-30);border-radius:16px;background:var(--color-surface);transition:border-color .2s }
.dz-media-bulk-item.selected { border-color:var(--color-info-tint-50);box-shadow:0 0 0 1px color-mix(in srgb, var(--color-info-tint-50) 22.35%, transparent) }
.dz-media-bulk-photo { display:grid;place-items:center;position:relative;min-height:195px;aspect-ratio:4/3;padding:16px;background:radial-gradient(ellipse at center,var(--color-info-shade-15),var(--color-primary-foreground));color:var(--color-info-shade-90);font-size:12px;text-align:center }
.dz-media-bulk-photo img { width:100%;height:100%;max-height:210px;object-fit:contain }
.dz-media-bulk-status { position:absolute;inset-block-start:10px;inset-inline-end:10px;padding:4px 8px;border:1px solid var(--color-info-shade-45);border-radius:20px;background:color-mix(in srgb, var(--color-primary-foreground) 87.06%, transparent);color:var(--color-info-tint-75);font-size:11px }
.dz-media-bulk-info { display:grid;gap:8px;padding:16px;align-content:start }
.dz-media-bulk-info h3 { font-size:15px;line-height:1.65;margin:0;color:var(--color-foreground) }
.dz-media-bulk-info small { overflow-wrap:anywhere;color:var(--color-info-shade-90);text-align:start;font-size:11px }
.dz-media-bulk-info p { margin:0;color:var(--color-muted);font-size:12px }
.dz-media-bulk-info .dz-media-bulk-credit { color:var(--color-info-tint-25) }
.dz-media-bulk-info > a { color:var(--color-info-tint-50);text-decoration:underline;text-underline-offset:3px;font-size:12px }
.dz-media-bulk-actions { display:flex;flex-wrap:wrap;gap:8px;margin-top:5px }
.dz-media-bulk-actions .dzadmin-button { font-size:12px }
.dz-media-bulk-footer { display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:12px;position:sticky;bottom:10px;z-index:3;padding:14px 16px;border:1px solid var(--color-info-shade-30);border-radius:14px;background:color-mix(in srgb, var(--color-surface) 94.9%, transparent);backdrop-filter:blur(16px) }
.dz-media-bulk-footer span { margin-inline-end:auto;color:var(--color-muted);font-size:12px }
@media(max-width:650px) {
  .dz-media-bulk-grid { grid-template-columns:repeat(auto-fill,minmax(200px,1fr)) }
  .dz-media-bulk-footer { bottom:0 }
  .dz-media-bulk-footer span { width:100% }
}
</style>
