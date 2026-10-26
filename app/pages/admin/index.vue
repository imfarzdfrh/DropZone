<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
const api = useCommerceApi()

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'داشبورد مدیریت | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

interface Stats {
  product_count: number; active_count: number; draft_count: number;
  category_count: number; brand_count: number; order_count: number; low_stock_count: number
}
const stats = ref<Stats | null>(null)
const error = ref('')
const entries = computed(() => [
  { label: 'کل محصولات', value: stats.value?.product_count ?? '—', note: 'ثبت‌شده در دیتابیس' },
  { label: 'محصولات فعال', value: stats.value?.active_count ?? '—', note: 'قابل نمایش برای مشتری' },
  { label: 'در انتظار انتشار', value: stats.value?.draft_count ?? '—', note: 'محصولات پیش‌نویس' },
  { label: 'موجودی رو به اتمام', value: stats.value?.low_stock_count ?? '—', note: 'SKU با موجودی ۳ یا کمتر' },
])

onMounted(async () => {
  try {
    stats.value = (await api.fetch<{ data: Stats }>(api.endpoint('/api/v1/admin/overview'))).data
  } catch { error.value = 'دریافت آمار فروشگاه ناموفق بود. اتصال دیتابیس را بررسی کنید.' }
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
      <NuxtLink class="dzadmin-button primary" to="/admin/products/new">＋ افزودن محصول</NuxtLink>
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
    <div class="dzadmin-split">
      <section class="dzadmin-card">
        <p class="dzadmin-kicker">QUICK ACTIONS</p>
        <h2>مدیریت روزمره فروشگاه</h2>
        <p class="dzadmin-description">اول برند و دسته‌بندی رو بساز، سپس محصول و موجودی رو تعریف کن.</p>
        <div class="dzadmin-spacer" />
        <div class="dzadmin-actions">
          <NuxtLink class="dzadmin-button primary" to="/admin/products/new">محصول جدید</NuxtLink>
          <NuxtLink class="dzadmin-button secondary" to="/admin/products">مدیریت محصولات</NuxtLink>
          <NuxtLink class="dzadmin-button secondary" to="/admin/catalog">برندها و دسته‌ها</NuxtLink>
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
