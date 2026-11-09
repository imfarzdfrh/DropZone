<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { percentFromPrice, priceFromPercent } from '~/utils/discountEditor'
import { collectSpecifications, rowsFromSpecifications, type SpecificationRow } from '~/utils/productSpecifications'
const api = useCommerceApi()
const shippingProfilesEnabled = String(useRuntimeConfig().public.shippingPackageProfilesEnabled) === 'true'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'ویرایش محصول | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

interface Category { slug: string; name_fa: string }
interface Brand { slug: string; name: string }
interface Variant {
  id: string; sku: string; title: string; price_toman: string; sale_price_toman: string | null;
  stock_on_hand: number; stock_reserved: number; is_active: boolean; options: Record<string, unknown>;
}
interface Product {
  id: string; slug: string; title_fa: string; title_en: string | null;
  description_fa: string | null; image_url: string | null; image_urls: string[]; category_slug: string;
  brand_slug: string | null; kind: string; status: string;
  specifications: Record<string, unknown>; variants: Variant[];
}
const route = useRoute()
const product = ref<Product | null>(null)
const categories = ref<Category[]>([])
const brands = ref<Brand[]>([])
const specRows = ref<SpecificationRow[]>([])
const categoryName = computed(() =>
  categories.value.find((category) => category.slug === product.value?.category_slug)?.name_fa || '',
)
const imageUrls = ref<string[]>([])
const uploadingImages = ref(false)
const loading = ref(false)
const error = ref('')
const success = ref('')
interface ApprovalState {
  fingerprint: string
  ready_for_review: boolean
  status: 'unreviewed' | 'approved' | 'stale' | 'revoked'
  checks: { active_product: boolean; image_saved: boolean; specifications_present: boolean; priced_and_available_variant: boolean }
  event: { supplier_name: string | null; review_note: string; created_at: string } | null
}
const approval = ref<ApprovalState | null>(null)
const approvalBusy = ref(false)
const approvalError = ref('')
const approvalSuccess = ref('')
const approvalForm = reactive({
  supplier_name: '',
  supplier_reference: '',
  review_note: '',
  image_rights_confirmed: false,
  price_stock_confirmed: false,
  specifications_confirmed: false,
  fulfillment_confirmed: false,
})
async function loadApproval() {
  try {
    const response = await api.fetch<{ data: ApprovalState }>(
      api.endpoint(`/api/v1/admin/product-approvals/${id}`),
    )
    approval.value = response.data
  } catch {
    approvalError.value = 'خواندن وضعیت تأیید ناموفق بود. Migration 009 و اتصال مدیر را بررسی کن.'
  }
}
async function submitApproval(action: 'approve' | 'revoke') {
  if (!approval.value || approvalBusy.value) return
  approvalError.value = ''
  approvalSuccess.value = ''
  if (!window.confirm(action === 'approve'
    ? 'صحت قیمت، موجودی، مشخصات، حقوق تصاویر و تأمین‌کننده این محصول را شخصاً بررسی و تأیید کرده‌ای؟'
    : 'تأیید ثبت‌شده این محصول لغو شود؟')) return
  approvalBusy.value = true
  try {
    await api.fetch(api.endpoint(`/api/v1/admin/product-approvals/${id}`), {
      method: 'POST',
      body: {
        action,
        fingerprint: approval.value.fingerprint,
        review_note: approvalForm.review_note,
        ...(action === 'approve' ? {
          supplier_name: approvalForm.supplier_name,
          supplier_reference: approvalForm.supplier_reference,
          image_rights_confirmed: approvalForm.image_rights_confirmed,
          price_stock_confirmed: approvalForm.price_stock_confirmed,
          specifications_confirmed: approvalForm.specifications_confirmed,
          fulfillment_confirmed: approvalForm.fulfillment_confirmed,
        } : {}),
      },
    })
    await loadApproval()
    approvalForm.review_note = ''
    approvalSuccess.value = action === 'approve' ? 'تأیید این نسخه از محصول ثبت شد؛ پرداخت واقعی هنوز فعال نیست.' : 'لغو تأیید ثبت شد.'
  } catch (err: unknown) {
    const failure = err as { data?: { statusMessage?: string }; statusMessage?: string }
    approvalError.value = failure.data?.statusMessage || failure.statusMessage ||
      'ثبت نتیجه بازبینی ناموفق بود؛ صفحه را تازه‌سازی کن.'
  } finally {
    approvalBusy.value = false
  }
}

const adding = ref(false)
const newVariant = reactive({
  sku: '', title: '', price_toman: '', sale_price_toman: '',
  stock_on_hand: 0, is_active: true, options: {},
})
function applyPercent(target: { price_toman: string; sale_price_toman: string | null }, event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.value.trim()) return
  const computed = priceFromPercent(target.price_toman, Number(input.value))
  if (computed === null) {
    error.value = 'درصد تخفیف باید بین ۱ تا ۹۹ و قیمت اصلی معتبر باشد.'
    return
  }
  error.value = ''
  target.sale_price_toman = computed
}

const id = String(route.params.id)

async function loadProduct() {
  const response = await api.fetch<{ data: Product }>(api.endpoint(`/api/v1/admin/products/${id}`))
  product.value = response.data
  imageUrls.value = response.data.image_urls?.length ? [...response.data.image_urls] : response.data.image_url ? [response.data.image_url] : []
  specRows.value = rowsFromSpecifications(response.data.specifications || {})
  await loadApproval()
}
onMounted(async () => {
  try {
    const [c, b] = await Promise.all([
      api.fetch<{ data: Category[] }>(api.endpoint('/api/v1/categories')),
      api.fetch<{ data: Brand[] }>(api.endpoint('/api/v1/brands')),
    ])
    categories.value = c.data
    brands.value = b.data
    await loadProduct()
  } catch { error.value = 'بارگذاری اطلاعات محصول ناموفق بود.' }
})

async function saveProduct() {
  if (!product.value || uploadingImages.value) return
  error.value = ''; success.value = ''
  const result = collectSpecifications(specRows.value)
  if (result.error) { error.value = result.error; return }
  const specifications = result.data
  loading.value = true
  try {
    const { variants: _variants, id: _id, ...payload } = product.value
    await api.fetch(api.endpoint(`/api/v1/admin/products/${id}`), { method: 'PUT', body: { ...payload, image_url: imageUrls.value[0] || null, image_urls: imageUrls.value, specifications } })
    success.value = 'اطلاعات و تصاویر محصول ذخیره شدند و در فروشگاه نمایش داده می‌شوند.'
    await loadProduct()
  } catch (err: unknown) { error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'ذخیره محصول ناموفق بود.' }
  finally { loading.value = false }
}

async function reloadVariants() {
  const response = await api.fetch<{ data: Product }>(api.endpoint(`/api/v1/admin/products/${id}`))
  if (product.value) product.value.variants = response.data.variants
  await loadApproval()
}

async function saveVariant(variant: Variant) {
  error.value = ''; success.value = ''; loading.value = true
  try {
    await api.fetch(api.endpoint(`/api/v1/admin/variants/${variant.id}`), {
      method: 'PUT', body: {
        sku: variant.sku, title: variant.title, options: variant.options,
        price_toman: variant.price_toman,
        sale_price_toman: variant.sale_price_toman || null,
        stock_on_hand: variant.stock_on_hand,
        is_active: variant.is_active,
      },
    })
    success.value = `تغییرات مدل ${variant.sku} ذخیره شد.`
    await reloadVariants()
  } catch (err: unknown) { error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'ذخیره قیمت یا موجودی ناموفق بود.' }
  finally { loading.value = false }
}

async function addVariant() {
  error.value = ''; success.value = ''; loading.value = true
  try {
    await api.fetch(api.endpoint(`/api/v1/admin/products/${id}/variants`), {
      method: 'POST', body: { ...newVariant, sale_price_toman: newVariant.sale_price_toman || null },
    })
    Object.assign(newVariant, { sku: '', title: '', price_toman: '', sale_price_toman: '', stock_on_hand: 0 })
    success.value = 'مدل جدید اضافه شد.'
    adding.value = false
    await reloadVariants()
  } catch (err: unknown) { error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'ایجاد مدل ناموفق بود.' }
  finally { loading.value = false }
}
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">PRODUCT EDITOR / 05</p>
        <h1 class="dzadmin-heading">ویرایش محصول</h1>
        <p class="dzadmin-description">اطلاعات محصول، قیمت، تخفیف و موجودی هر SKU رو مستقل از هم ویرایش کن.</p>
      </div>
      <NuxtLink class="dzadmin-button ghost" to="/admin/products">بازگشت به محصولات</NuxtLink>
    </div>
    <div v-if="error" class="dzadmin-notice" role="alert">{{ error }}</div>
    <div v-if="success" class="dzadmin-success" role="status">{{ success }}</div>
    <div v-if="!product" class="dzadmin-card dzadmin-empty">در حال دریافت اطلاعات محصول...</div>
    <template v-else>
      <AdminShippingProfiles v-if="product.kind === 'physical' && shippingProfilesEnabled"
        :product-id="product.id" />
      <div v-if="product.kind === 'physical' && shippingProfilesEnabled" class="dzadmin-spacer" />
      <section class="dzadmin-card">
        <h2>ویرایش اطلاعات اصلی</h2>
        <form class="dzadmin-stack" @submit.prevent="saveProduct">
          <div class="dzadmin-form-grid">
            <div class="dzadmin-field"><label for="edit-name">نام فارسی</label><input id="edit-name" v-model="product.title_fa" required></div>
            <div class="dzadmin-field"><label for="edit-name-en">نام انگلیسی</label><input id="edit-name-en" v-model="product.title_en" dir="ltr"></div>
            <div class="dzadmin-field"><label for="edit-slug">آدرس محصول</label><input id="edit-slug" v-model="product.slug" dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*" required></div>
            <div class="dzadmin-field wide"><AdminProductGallery v-model="imageUrls" :product-slug="product.slug" :disabled="loading" @busy-change="uploadingImages = $event" /></div>
            <div class="dzadmin-field"><label for="edit-category">دسته‌بندی</label><select id="edit-category" v-model="product.category_slug"><option v-for="c in categories" :key="c.slug" :value="c.slug">{{ c.name_fa }}</option></select></div>
            <div class="dzadmin-field"><label for="edit-brand">برند</label><select id="edit-brand" v-model="product.brand_slug"><option :value="null">بدون برند</option><option v-for="b in brands" :key="b.slug" :value="b.slug">{{ b.name }}</option></select></div>
            <div class="dzadmin-field"><label for="edit-kind">نوع محصول</label><select id="edit-kind" v-model="product.kind"><option value="physical">فیزیکی</option><option value="digital">دیجیتال</option></select></div>
            <div class="dzadmin-field"><label for="edit-status">وضعیت انتشار</label><select id="edit-status" v-model="product.status"><option value="draft">پیش‌نویس</option><option value="active">فعال</option><option value="archived">آرشیو</option></select></div>
            <div class="dzadmin-field wide"><label for="edit-description">توضیحات</label><textarea id="edit-description" v-model="product.description_fa" rows="4"></textarea></div>
            <AdminProductSpecifications
              v-model="specRows"
              :category-slug="product.category_slug"
              :category-name="categoryName"
            />
          </div>
          <button class="dzadmin-button primary" type="submit" :disabled="loading || uploadingImages">{{ uploadingImages ? 'آپلود تصاویر در حال انجام است...' : loading ? 'در حال ذخیره...' : 'ذخیره اطلاعات و تصاویر محصول' }}</button>
        </form>
      </section>
      <div class="dzadmin-spacer" />
      <section class="dzadmin-card dz-approval-card">
        <p class="dzadmin-kicker">SELLER VERIFICATION / AUDIT</p>
        <h2>تأیید رسمی اطلاعات محصول</h2>
        <p class="dzadmin-description">
          فقط بعد از بررسی واقعی تأمین‌کننده، موجودی، قیمت، اطلاعات و حقوق استفاده از عکس تأیید کن.
          تأیید نسخه‌دار است و با هر تغییر مؤثر در مشخصات یا SKUها اعتبارش از دست می‌رود.
        </p>
        <p class="dzadmin-note">این تأیید اجازه دریافت پول یا ثبت سفارش عملیاتی نیست؛ آن قابلیت‌ها هنوز قفل هستند.</p>
        <p v-if="approvalError" class="dzadmin-notice" role="alert">{{ approvalError }}</p>
        <p v-if="approvalSuccess" class="dzadmin-success" role="status">{{ approvalSuccess }}</p>
        <template v-if="approval">
          <p class="dz-approval-label">
            وضعیت:
            <strong>{{ approval.status === 'approved' ? 'تأییدشده برای اطلاعات فعلی' : approval.status === 'stale' ? 'تأیید قبلی نامعتبر شده' : approval.status === 'revoked' ? 'تأیید لغوشده' : 'هنوز تأیید نشده' }}</strong>
          </p>
          <p v-if="approval.event" class="dzadmin-note">
            آخرین بررسی: {{ new Date(approval.event.created_at).toLocaleString('fa-IR') }} —
            {{ approval.event.supplier_name || 'ثبت لغو تأیید' }}
          </p>
          <div class="dz-approval-checks">
            <span :class="{ ok: approval.checks.active_product }">محصول و دسته فعال</span>
            <span :class="{ ok: approval.checks.image_saved }">عکس ثبت‌شده</span>
            <span :class="{ ok: approval.checks.specifications_present }">مشخصات درج‌شده</span>
            <span :class="{ ok: approval.checks.priced_and_available_variant }">مدل دارای قیمت و موجودی آزاد</span>
          </div>
          <div class="dzadmin-form-grid dz-approval-fields">
            <div class="dzadmin-field">
              <label for="supplier-name">نام تأمین‌کننده واقعی</label>
              <input id="supplier-name" v-model.trim="approvalForm.supplier_name" maxlength="200" autocomplete="off" :disabled="approvalBusy">
            </div>
            <div class="dzadmin-field">
              <label for="supplier-reference">شناسه استعلام / فاکتور / مدرک تأمین</label>
              <input id="supplier-reference" v-model.trim="approvalForm.supplier_reference" maxlength="300" autocomplete="off" :disabled="approvalBusy">
            </div>
            <div class="dzadmin-field wide">
              <label for="approval-note">توضیح بررسی (حداقل ۱۰ حرف)</label>
              <textarea id="approval-note" v-model.trim="approvalForm.review_note" maxlength="1500" rows="3" :disabled="approvalBusy" />
            </div>
            <div class="dzadmin-field wide dz-approval-consents">
              <label><input v-model="approvalForm.price_stock_confirmed" type="checkbox" :disabled="approvalBusy"> قیمت و موجودی را واقعاً با تأمین‌کننده بررسی کردم</label>
              <label><input v-model="approvalForm.image_rights_confirmed" type="checkbox" :disabled="approvalBusy"> مدل عکس و حق استفاده تجاری از تصویر را بررسی کردم</label>
              <label><input v-model="approvalForm.specifications_confirmed" type="checkbox" :disabled="approvalBusy"> مشخصات دقیق، مدل و نوع محصول را بررسی کردم</label>
              <label><input v-model="approvalForm.fulfillment_confirmed" type="checkbox" :disabled="approvalBusy"> روش تحویل/ارسال کالا و امکان تأمین را بررسی کردم</label>
            </div>
            <div class="dzadmin-actions dz-approval-actions">
              <button type="button" class="dzadmin-button primary"
                :disabled="approvalBusy || loading || !approval.ready_for_review || approval.status === 'approved' || !approvalForm.supplier_name || !approvalForm.supplier_reference || approvalForm.review_note.length < 10 || !approvalForm.price_stock_confirmed || !approvalForm.image_rights_confirmed || !approvalForm.specifications_confirmed || !approvalForm.fulfillment_confirmed"
                @click="submitApproval('approve')">تأیید اطلاعات این نسخه</button>
              <button type="button" class="dzadmin-button ghost"
                :disabled="approvalBusy || !['approved', 'stale'].includes(approval.status) || approvalForm.review_note.length < 10"
                @click="submitApproval('revoke')">لغو تأیید (با ثبت دلیل)</button>
              <button type="button" class="dzadmin-button secondary" :disabled="approvalBusy" @click="loadApproval">بازخوانی وضعیت</button>
            </div>
          </div>
        </template>
      </section>
      <div class="dzadmin-spacer" />
      <section class="dzadmin-card">
        <div class="dzadmin-section-head">
          <h2 style="margin:0">مدل‌ها، قیمت و موجودی</h2>
          <button class="dzadmin-button secondary" type="button" @click="adding = !adding">{{ adding ? 'بستن فرم' : '＋ افزودن مدل (SKU)' }}</button>
        </div>
        <form v-if="adding" class="dzadmin-form-grid" style="margin-bottom:26px" @submit.prevent="addVariant">
          <div class="dzadmin-field"><label for="new-sku">SKU جدید</label><input id="new-sku" v-model="newVariant.sku" dir="ltr" required placeholder="DZ-...-002"></div>
          <div class="dzadmin-field"><label for="new-variant-title">نام مدل</label><input id="new-variant-title" v-model="newVariant.title" required></div>
          <div class="dzadmin-field"><label for="new-price">قیمت (تومان)</label><input id="new-price" v-model="newVariant.price_toman" dir="ltr" inputmode="numeric" pattern="[0-9]+" required></div>
          <div class="dzadmin-field"><label for="new-discount-percent">تخفیف درصدی (اختیاری)</label><input id="new-discount-percent" type="number" min="1" max="99" step="1" placeholder="8" @change="applyPercent(newVariant, $event)"><small class="dzadmin-note">قیمت تخفیف خودکار بر حسب تومان محاسبه می‌شود.</small></div>
          <div class="dzadmin-field"><label for="new-sale">قیمت تخفیف (تومان)</label><input id="new-sale" v-model="newVariant.sale_price_toman" dir="ltr" inputmode="numeric" pattern="[0-9]*"></div>
          <div class="dzadmin-field"><label for="new-stock">موجودی</label><input id="new-stock" v-model.number="newVariant.stock_on_hand" type="number" min="0" required></div>
          <div class="dzadmin-field"><label> </label><button class="dzadmin-button primary" type="submit" :disabled="loading">ثبت مدل جدید</button></div>
        </form>
        <div v-for="variant in product.variants" :key="variant.id" style="padding:22px 0;border-top:1px solid #2b3645">
          <form class="dzadmin-form-grid" @submit.prevent="saveVariant(variant)">
            <div class="dzadmin-field"><label :for="`sku-${variant.id}`">SKU</label><input :id="`sku-${variant.id}`" v-model="variant.sku" dir="ltr" required></div>
            <div class="dzadmin-field"><label :for="`title-${variant.id}`">نام مدل</label><input :id="`title-${variant.id}`" v-model="variant.title" required></div>
            <div class="dzadmin-field"><label :for="`price-${variant.id}`">قیمت (تومان)</label><input :id="`price-${variant.id}`" v-model="variant.price_toman" dir="ltr" inputmode="numeric" required></div>
            <div class="dzadmin-field"><label :for="`discount-${variant.id}`">تخفیف درصدی</label><input :id="`discount-${variant.id}`" type="number" min="1" max="99" step="1" placeholder="مثلاً ۸" :value="percentFromPrice(variant.price_toman, variant.sale_price_toman) ?? ''" @change="applyPercent(variant, $event)"></div>
            <div class="dzadmin-field"><label :for="`sale-${variant.id}`">قیمت تخفیف (تومان)</label><input :id="`sale-${variant.id}`" v-model="variant.sale_price_toman" dir="ltr" inputmode="numeric" pattern="[0-9]*"><small v-if="percentFromPrice(variant.price_toman, variant.sale_price_toman) !== null" class="dzadmin-note">تخفیف: {{ percentFromPrice(variant.price_toman, variant.sale_price_toman) }}٪ — در صورت موجودی و فعال بودن، در Hot Deals نمایش داده می‌شود.</small></div>
            <div class="dzadmin-field"><label :for="`stock-${variant.id}`">موجودی کل (رزروشده: {{ variant.stock_reserved }})</label><input :id="`stock-${variant.id}`" v-model.number="variant.stock_on_hand" type="number" min="0" required></div>
            <div class="dzadmin-field"><label :for="`active-${variant.id}`">وضعیت مدل</label><select :id="`active-${variant.id}`" v-model="variant.is_active"><option :value="true">فعال</option><option :value="false">غیرفعال</option></select></div>
            <div class="dzadmin-field wide"><button class="dzadmin-button primary" type="submit" :disabled="loading">ذخیره تغییرات این مدل</button></div>
          </form>
        </div>
      </section>
    </template>
  </AdminShell>
</template>

<style scoped>
.dz-approval-card{display:grid;gap:14px}
.dz-approval-label{border:1px solid #486078;border-radius:12px;background:#182438;padding:12px 16px;color:#dae3ed}
.dz-approval-label strong{color:#93e9d9}
.dz-approval-checks{display:flex;flex-wrap:wrap;gap:10px}
.dz-approval-checks span{border-radius:12px;padding:9px 12px;border:1px solid #7e553d;background:#8c482015;color:#ecb9a2;font-size:12px}
.dz-approval-checks span.ok{border-color:#438b7e;background:#3f9c8422;color:#91e7cc}
.dz-approval-consents{display:grid;gap:10px}
.dz-approval-consents label{display:flex;align-items:center;gap:9px;font-size:13px;line-height:1.7;color:#c7d6e2}
.dz-approval-consents input{accent-color:#72e2ce}
.dz-approval-actions{flex-wrap:wrap;gap:10px}
</style>
