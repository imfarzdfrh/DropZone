<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
const api = useCommerceApi()

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'دسته‌بندی و برندها | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

interface Category { slug: string; name_fa: string; name_en?: string | null }
interface Brand { slug: string; name: string }
const categories = ref<Category[]>([])
const brands = ref<Brand[]>([])
const category = reactive({ slug: '', name_fa: '', name_en: '' })
const brand = reactive({ slug: '', name: '' })
const loading = ref(false)
const error = ref('')
const success = ref('')

async function load() {
  try {
    const [c, b] = await Promise.all([
      api.fetch<{ data: Category[] }>(api.endpoint('/api/v1/categories')),
      api.fetch<{ data: Brand[] }>(api.endpoint('/api/v1/brands')),
    ])
    categories.value = c.data
    brands.value = b.data
  } catch { error.value = 'لیست برندها یا دسته‌بندی‌ها بارگذاری نشد.' }
}
async function addCategory() {
  loading.value = true; error.value = ''; success.value = ''
  try {
    await api.fetch(api.endpoint('/api/v1/admin/categories'), { method: 'POST', body: { ...category } })
    category.slug = ''; category.name_fa = ''; category.name_en = ''
    success.value = 'دسته‌بندی با موفقیت ایجاد شد.'
    await load()
  } catch { error.value = 'افزودن دسته‌بندی ناموفق بود؛ اسلاگ تکراری یا اطلاعات نامعتبر است.' }
  finally { loading.value = false }
}
async function addBrand() {
  loading.value = true; error.value = ''; success.value = ''
  try {
    await api.fetch(api.endpoint('/api/v1/admin/brands'), { method: 'POST', body: { ...brand } })
    brand.slug = ''; brand.name = ''
    success.value = 'برند با موفقیت ایجاد شد.'
    await load()
  } catch { error.value = 'افزودن برند ناموفق بود؛ اسلاگ تکراری یا اطلاعات نامعتبر است.' }
  finally { loading.value = false }
}
onMounted(() => { void load() })
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">CATALOG SETUP / 03</p>
        <h1 class="dzadmin-heading">برندها و دسته‌بندی‌ها</h1>
        <p class="dzadmin-description">دسته‌بندی و برندهایی که اینجا تعریف می‌کنی در API عمومی فروشگاه و بخش انتخاب قطعات قابل استفاده‌اند.</p>
      </div>
    </div>
    <div v-if="error" class="dzadmin-notice" role="alert">{{ error }}</div>
    <div v-if="success" class="dzadmin-success" role="status">{{ success }}</div>
    <div class="dzadmin-columns">
      <section class="dzadmin-card">
        <h2>＋ ایجاد دسته‌بندی</h2>
        <form class="dzadmin-stack" @submit.prevent="addCategory">
          <div class="dzadmin-field"><label for="category-name">نام فارسی</label><input id="category-name" v-model="category.name_fa" required placeholder="مثلاً مانیتور گیمینگ"></div>
          <div class="dzadmin-field"><label for="category-en">نام انگلیسی (اختیاری)</label><input id="category-en" v-model="category.name_en" dir="ltr" placeholder="Gaming Monitors"></div>
          <div class="dzadmin-field"><label for="category-slug">اسلاگ انگلیسی</label><input id="category-slug" v-model="category.slug" dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*" required placeholder="gaming-monitors"></div>
          <Button class="dzadmin-button" variant="primary" size="sm" :disabled="loading" type="submit">ثبت دسته‌بندی</Button>
        </form>
        <hr class="dzadmin-divider">
        <h2>دسته‌بندی‌های فعلی</h2>
        <div v-for="c in categories" :key="c.slug" style="padding:10px 0;border-bottom:1px solid var(--color-info-shade-15)">
          <strong>{{ c.name_fa }}</strong><small class="dzadmin-note" style="display:block;direction:ltr;text-align:right">{{ c.slug }}</small>
        </div>
        <p v-if="!categories.length" class="dzadmin-note">هنوز دسته‌بندی‌ای ثبت نشده است.</p>
      </section>
      <section class="dzadmin-card">
        <h2>＋ ایجاد برند</h2>
        <form class="dzadmin-stack" @submit.prevent="addBrand">
          <div class="dzadmin-field"><label for="brand-name">نام برند</label><input id="brand-name" v-model="brand.name" required placeholder="مثلاً ASUS"></div>
          <div class="dzadmin-field"><label for="brand-slug">اسلاگ انگلیسی</label><input id="brand-slug" v-model="brand.slug" dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*" required placeholder="asus"></div>
          <Button class="dzadmin-button" variant="primary" size="sm" :disabled="loading" type="submit">ثبت برند</Button>
        </form>
        <hr class="dzadmin-divider">
        <h2>برندهای فعلی</h2>
        <div v-for="b in brands" :key="b.slug" style="padding:10px 0;border-bottom:1px solid var(--color-info-shade-15)">
          <strong>{{ b.name }}</strong><small class="dzadmin-note" style="display:block;direction:ltr;text-align:right">{{ b.slug }}</small>
        </div>
        <p v-if="!brands.length" class="dzadmin-note">هنوز برندی ثبت نشده است.</p>
      </section>
    </div>
  </AdminShell>
</template>
