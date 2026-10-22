<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'محصول جدید | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

interface Category { slug: string; name_fa: string }
interface Brand { slug: string; name: string }
const categories = ref<Category[]>([])
const brands = ref<Brand[]>([])
const loading = ref(false)
const error = ref('')
const product = reactive({
  title_fa: '', title_en: '', slug: '', description_fa: '', image_url: '',
  category_slug: '', brand_slug: '', kind: 'physical', status: 'draft',
})
const variant = reactive({
  sku: '', title: 'مدل پیش‌فرض', price_toman: '', sale_price_toman: '',
  stock_on_hand: 0, is_active: true, options: {},
})
const specsText = ref('{}')

onMounted(async () => {
  try {
    const [c, b] = await Promise.all([
      $fetch<{ data: Category[] }>('/api/v1/categories'),
      $fetch<{ data: Brand[] }>('/api/v1/brands'),
    ])
    categories.value = c.data
    brands.value = b.data
    if (c.data.length) product.category_slug = c.data[0]!.slug
  } catch { error.value = 'دسته‌بندی‌ها و برندها دریافت نشدند. دیتابیس را بررسی کنید.' }
})

async function submit() {
  error.value = ''
  let specifications: Record<string, unknown>
  try {
    const parsed = JSON.parse(specsText.value)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not object')
    specifications = parsed
  } catch {
    error.value = 'مشخصات فنی باید یک JSON object معتبر باشد.'
    return
  }
  loading.value = true
  try {
    const response = await $fetch<{ data: { id: string } }>('/api/v1/admin/products', {
      method: 'POST',
      body: { ...product, brand_slug: product.brand_slug || null, specifications,
        variant: { ...variant, sale_price_toman: variant.sale_price_toman || null } },
    })
    await navigateTo(`/admin/products/${response.data.id}`)
  } catch (err: unknown) {
    error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'ثبت محصول ناموفق بود؛ SKU، اسلاگ و اطلاعات را بررسی کنید.'
  } finally { loading.value = false }
}
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">NEW PRODUCT / 04</p>
        <h1 class="dzadmin-heading">افزودن محصول جدید</h1>
        <p class="dzadmin-description">اطلاعات محصول و اولین مدل قابل فروش (SKU) رو ثبت کن. برای شروع بهتره وضعیت «پیش‌نویس» بمونه.</p>
      </div>
      <NuxtLink class="dzadmin-button ghost" to="/admin/products">بازگشت به محصولات</NuxtLink>
    </div>
    <div v-if="error" class="dzadmin-notice" role="alert">{{ error }}</div>
    <form class="dzadmin-stack" @submit.prevent="submit">
      <section class="dzadmin-card">
        <h2>۱. اطلاعات اصلی محصول</h2>
        <div class="dzadmin-form-grid">
          <div class="dzadmin-field"><label for="title-fa">نام فارسی *</label><input id="title-fa" v-model="product.title_fa" required placeholder="مانیتور گیمینگ ASUS"></div>
          <div class="dzadmin-field"><label for="title-en">نام انگلیسی</label><input id="title-en" v-model="product.title_en" dir="ltr" placeholder="ASUS Gaming Monitor"></div>
          <div class="dzadmin-field"><label for="product-slug">آدرس انگلیسی (slug) *</label><input id="product-slug" v-model="product.slug" dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*" required placeholder="asus-gaming-monitor"></div>
          <div class="dzadmin-field"><label for="product-image">لینک تصویر محصول</label><input id="product-image" v-model="product.image_url" type="url" dir="ltr" placeholder="https://.../monitor.webp"></div>
          <div class="dzadmin-field"><label for="category">دسته‌بندی *</label>
            <select id="category" v-model="product.category_slug" required>
              <option disabled value="">انتخاب دسته‌بندی</option>
              <option v-for="c in categories" :key="c.slug" :value="c.slug">{{ c.name_fa }}</option>
            </select>
          </div>
          <div class="dzadmin-field"><label for="brand">برند</label>
            <select id="brand" v-model="product.brand_slug"><option value="">بدون برند</option><option v-for="b in brands" :key="b.slug" :value="b.slug">{{ b.name }}</option></select>
          </div>
          <div class="dzadmin-field"><label for="kind">نوع محصول</label>
            <select id="kind" v-model="product.kind"><option value="physical">فیزیکی</option><option value="digital">دیجیتال</option></select>
          </div>
          <div class="dzadmin-field"><label for="status">وضعیت نمایش</label>
            <select id="status" v-model="product.status"><option value="draft">پیش‌نویس (پیشنهادی)</option><option value="active">فعال</option><option value="archived">آرشیو</option></select>
          </div>
          <div class="dzadmin-field wide"><label for="description">توضیحات محصول</label><textarea id="description" v-model="product.description_fa" rows="5" placeholder="اطلاعات فنی و توضیحات محصول..."></textarea></div>
          <div class="dzadmin-field wide"><label for="specs">مشخصات فنی (JSON)</label><textarea id="specs" v-model="specsText" dir="ltr" rows="3" spellcheck="false" placeholder='{"refreshRateHz":180,"resolution":"1920x1080"}'></textarea><small class="dzadmin-note">مثال: {"refreshRateHz": 180, "resolution": "1920x1080"}</small></div>
        </div>
      </section>
      <section class="dzadmin-card">
        <h2>۲. قیمت و موجودی مدل اولیه</h2>
        <div class="dzadmin-form-grid">
          <div class="dzadmin-field"><label for="sku">SKU یکتا *</label><input id="sku" v-model="variant.sku" dir="ltr" required placeholder="DZ-ASUS-MONITOR-001"></div>
          <div class="dzadmin-field"><label for="variant-title">نام مدل *</label><input id="variant-title" v-model="variant.title" required placeholder="نسخه مشکی"></div>
          <div class="dzadmin-field"><label for="price">قیمت (تومان) *</label><input id="price" v-model="variant.price_toman" dir="ltr" inputmode="numeric" pattern="[0-9]+" required placeholder="12500000"></div>
          <div class="dzadmin-field"><label for="sale">قیمت با تخفیف (تومان)</label><input id="sale" v-model="variant.sale_price_toman" dir="ltr" inputmode="numeric" pattern="[0-9]*" placeholder="اختیاری"></div>
          <div class="dzadmin-field"><label for="stock">تعداد در انبار</label><input id="stock" v-model.number="variant.stock_on_hand" type="number" min="0" max="1000000" required></div>
        </div>
        <p class="dzadmin-note">همه قیمت‌ها بر حسب تومان ذخیره می‌شن؛ قیمت مرورگر هرگز مبنای تأیید پرداخت نیست.</p>
      </section>
      <div class="dzadmin-actions">
        <button class="dzadmin-button primary" type="submit" :disabled="loading || !categories.length">{{ loading ? 'در حال ذخیره...' : 'ثبت محصول در دیتابیس ←' }}</button>
        <NuxtLink class="dzadmin-button ghost" to="/admin/products">انصراف</NuxtLink>
      </div>
    </form>
  </AdminShell>
</template>
