<script setup lang="ts">
import '~/assets/css/dropzone-admin.css'
const api = useCommerceApi()
const shippingQuotesEnabled = String(useRuntimeConfig().public.shippingQuotesEnabled) === 'true'

const admin = ref<{ name: string; email: string } | null>(null)
const leaving = ref(false)
const links = [
  { to: '/admin', icon: '◈', label: 'داشبورد' },
  { to: '/admin/products', icon: '▦', label: 'محصولات' },
  { to: '/admin/orders', icon: '◷', label: 'سفارش‌ها' },
  ...(shippingQuotesEnabled ? [{ to: '/admin/shipping', icon: '▱', label: 'استعلام هزینه ارسال' }] : []),
  { to: '/admin/products/new', icon: '＋', label: 'محصول جدید' },
  { to: '/admin/catalog', icon: '⬡', label: 'برندها و دسته‌بندی‌ها' },
]

onMounted(async () => {
  try {
    const response = await api.fetch<{ data: { name: string; email: string } }>(api.endpoint('/api/v1/admin/auth/session'))
    admin.value = response.data
  } catch {
    await navigateTo('/admin/login')
  }
})

async function logout() {
  leaving.value = true
  try {
    await api.fetch(api.endpoint('/api/v1/admin/auth/logout'), { method: 'POST' })
    await navigateTo('/admin/login')
  } finally {
    leaving.value = false
  }
}
</script>

<template>
  <div class="dzadmin-app" dir="rtl">
    <aside class="dzadmin-sidebar">
      <NuxtLink class="dzadmin-logo" to="/admin">
        <span class="dzadmin-mark">D</span>
        <span>DROPZONE <small>CONTROL CENTER</small></span>
      </NuxtLink>
      <nav class="dzadmin-nav flex flex-col gap-1.5" aria-label="منوی پنل مدیریت">
        <span class="dzadmin-sidebar-label">مدیریت فروشگاه</span>
        <NuxtLink v-for="link in links" :key="link.to" :to="link.to" :exact-active-class="'router-link-active'">
          <span class="dzadmin-nav-icon flex flex-col gap-1.5" aria-hidden="true">{{ link.icon }}</span>
          {{ link.label }}
        </NuxtLink>
      </nav>
      <div class="dzadmin-sidebar-bottom mt-auto grid gap-2.5">
        <div class="dzadmin-profile">
          <strong>{{ admin?.name || 'مدیر فروشگاه' }}</strong>
          <small>{{ admin?.email || 'پنل امن مدیریت' }}</small>
        </div>
        <button class="dzadmin-button ghost" type="button" :disabled="leaving" @click="logout">خروج از حساب <StoreIcon name="arrow" :size="16" /></button>
      </div>
    </aside>
    <main class="dzadmin-main">
      <header class="dzadmin-topline">
        <p>پنل مدیریت / فروشگاه آنلاین گیمینگ</p>
        <div class="dzadmin-actions"><NuxtLink to="/" target="_blank">مشاهده سایت <StoreIcon name="arrow" :size="16" /></NuxtLink><button class="dzadmin-mobile-logout" type="button" :disabled="leaving" @click="logout">خروج</button></div>
      </header>
      <slot />
    </main>
  </div>
</template>
