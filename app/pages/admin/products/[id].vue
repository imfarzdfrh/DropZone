<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { percentFromPrice, priceFromPercent } from '~/utils/discountEditor'
import { collectSpecifications, rowsFromSpecifications, type SpecificationRow } from '~/utils/productSpecifications'
const api = useCommerceApi()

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
