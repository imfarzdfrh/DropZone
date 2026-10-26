<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
const api = useCommerceApi()

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'مدیریت محصولات | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

interface ProductRow {
  id: string; title_fa: string; slug: string; image_url: string | null;
  status: 'draft' | 'active' | 'archived'; category_name_fa: string;
  brand_name: string | null; starting_price_toman: string | null;
  available_units: number; variant_count: number
}
const products = ref<ProductRow[]>([])
const page = ref(1)
const totalPages = ref(1)
const total = ref(0)
const q = ref('')
const status = ref('')
const loading = ref(false)
const error = ref('')

function toman(amount: string | null) {
  return amount === null ? '—' : `${new Intl.NumberFormat('fa-IR').format(BigInt(amount))} تومان`
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const result = await api.fetch<{ data: ProductRow[]; pagination: { total: number; totalPages: number } }>(api.endpoint('/api/v1/admin/products'), {
      query: { q: q.value, status: status.value, page: page.value },
    })
    products.value = result.data
    total.value = result.pagination.total
    totalPages.value = Math.max(1, result.pagination.totalPages)
  } catch {
    error.value = 'لیست محصولات بارگذاری نشد.'
  } finally { loading.value = false }
}
function applyFilter() { page.value = 1; void load() }
function goPage(delta: number) { page.value += delta; void load() }
onMounted(() => { void load() })
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">INVENTORY MANAGEMENT / 02</p>
        <h1 class="dzadmin-heading">محصولات فروشگاه</h1>
        <p class="dzadmin-description">مدیریت وضعیت انتشار، قیمت، مشخصات و موجودی واقعی محصولات.</p>
      </div>
      <NuxtLink class="dzadmin-button primary" to="/admin/products/new">＋ محصول جدید</NuxtLink>
    </div>
    <section class="dzadmin-card">
      <form class="dzadmin-toolbar" @submit.prevent="applyFilter">
        <input v-model="q" class="dzadmin-search" type="search" placeholder="جستجو با نام یا اسلاگ محصول..." aria-label="جستجوی محصولات">
        <select v-model="status" aria-label="فیلتر وضعیت" @change="applyFilter">
          <option value="">همه وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="draft">پیش‌نویس</option>
          <option value="archived">آرشیو</option>
        </select>
        <button class="dzadmin-button secondary" type="submit">جستجو</button>
      </form>
      <p class="dzadmin-note">{{ total }} محصول ثبت‌شده</p>
      <div v-if="error" class="dzadmin-notice" role="alert">{{ error }}</div>
      <div class="dzadmin-table-wrap">
        <table class="dzadmin-table">
          <thead><tr><th>محصول</th><th>دسته / برند</th><th>قیمت شروع</th><th>موجودی</th><th>وضعیت</th><th>عملیات</th></tr></thead>
          <tbody>
            <tr v-for="p in products" :key="p.id">
              <td>
                <div class="dzadmin-product">
                  <div class="dzadmin-product-thumb"><img v-if="p.image_url" :src="p.image_url" :alt="p.title_fa"><span v-else>▣</span></div>
                  <div><strong>{{ p.title_fa }}</strong><small>{{ p.slug }}</small></div>
                </div>
              </td>
              <td>{{ p.category_name_fa }}<div class="dzadmin-note">{{ p.brand_name || 'بدون برند' }}</div></td>
              <td>{{ toman(p.starting_price_toman) }}</td>
              <td>{{ p.available_units }} <small class="dzadmin-note">({{ p.variant_count }} مدل)</small></td>
              <td><span class="dzadmin-badge" :class="p.status">{{ p.status === 'active' ? 'فعال' : p.status === 'draft' ? 'پیش‌نویس' : 'آرشیو' }}</span></td>
              <td><NuxtLink :to="`/admin/products/${p.id}`">ویرایش ←</NuxtLink></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="!loading && !products.length" class="dzadmin-empty">محصولی با این فیلتر پیدا نشد. می‌تونی اولین محصول رو اضافه کنی.</div>
      <div class="dzadmin-actions" style="justify-content:space-between;margin-top:20px">
        <button class="dzadmin-button ghost" type="button" :disabled="loading || page <= 1" @click="goPage(-1)">صفحه قبل</button>
        <span class="dzadmin-note">صفحه {{ page }} از {{ totalPages }}</span>
        <button class="dzadmin-button ghost" type="button" :disabled="loading || page >= totalPages" @click="goPage(1)">صفحه بعد</button>
      </div>
    </section>
  </AdminShell>
</template>
