<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'رزرو موجودی | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })
const api = useCommerceApi()
interface Health {
  pending_orders: number
  held_rows: number
  held_units: string
  expired_orders: number
  inconsistent_orders: number
  sweeper_configured: boolean
}
interface ReservationEvent {
  id: string
  order_id: string
  order_number: string
  event_type: 'reserved' | 'customer_cancelled' | 'hold_expired'
  held_units: number
  created_at: string
}
const health = ref<Health | null>(null)
const events = ref<ReservationEvent[]>([])
const loading = ref(false)
const healthError = ref(false)
const historyError = ref(false)
const labels = { reserved: 'رزرو موجودی', customer_cancelled: 'لغو توسط مشتری', hold_expired: 'آزادسازی پس از انقضا' }
async function load() {
  if (loading.value) return
  loading.value = true
  health.value = null
  events.value = []
  healthError.value = false
  historyError.value = false
  try {
    const [status, history] = await Promise.allSettled([
      api.fetch<{ data: Health }>(api.endpoint('/api/v1/admin/orders/reservation-health')),
      api.fetch<{ data: ReservationEvent[] }>(api.endpoint('/api/v1/admin/orders/reservation-events')),
    ])
    if (status.status === 'fulfilled') health.value = status.value.data
    else healthError.value = true
    if (history.status === 'fulfilled') events.value = history.value.data
    else historyError.value = true
  } finally { loading.value = false }
}
onMounted(() => { void load() })
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">ORDERS / RESERVATIONS</p>
        <h1 class="dzadmin-heading">پایش رزرو موجودی</h1>
        <p class="dzadmin-description">گزارش فقط‌خواندنی رزروهای عملیاتی و تاریخچه آزادسازی موجودی.</p>
      </div>
      <div class="dzadmin-actions">
        <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/orders">سفارش‌ها</Button>
        <Button class="dzadmin-button" variant="secondary" size="sm" type="button" :disabled="loading" @click="load">تازه‌سازی</Button>
      </div>
    </div>
    <p v-if="loading" role="status" class="dzadmin-note">در حال دریافت اطلاعات…</p>
    <p v-if="healthError" role="alert" class="dzadmin-notice">گزارش رزرو در دسترس نیست؛ اتصال و Migration 011 را بررسی کن.</p>
    <section v-if="health" class="grid gap-4 mb-6" aria-label="وضعیت رزرو">
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div v-for="metric in [
          { label: 'سفارش در انتظار', value: health.pending_orders },
          { label: 'واحد رزروشده', value: health.held_units },
          { label: 'سفارش منقضی', value: health.expired_orders },
          { label: 'ناسازگاری وضعیت', value: health.inconsistent_orders }
        ]" :key="metric.label" class="dzadmin-card">
          <p class="dzadmin-note">{{ metric.label }}</p>
          <strong class="text-2xl tabular-nums">{{ metric.value }}</strong>
        </div>
      </div>
      <div class="dzadmin-card">
        <p>تنظیمات Worker: {{ health.sweeper_configured ? 'موجود' : 'غیرفعال یا ناقص' }}</p>
        <p class="dzadmin-note">وجود تنظیمات به معنی اجرای زمان‌بندی‌شده یا سلامت Worker نیست. پرداخت و ثبت سفارش عمومی غیرفعال‌اند.</p>
        <p v-if="health.expired_orders || health.inconsistent_orders" class="dzadmin-notice" role="status">رزرو منقضی یا ناسازگار نیازمند بررسی عملیاتی است. این صفحه موجودی را تغییر نمی‌دهد.</p>
      </div>
    </section>
    <section class="dzadmin-card">
      <h2 class="mb-4">آخرین رویدادهای رزرو</h2>
      <p class="dzadmin-note mb-4">حداکثر ۵۰ رویداد پس از اعمال Migration 014؛ تاریخچه قدیمی بازسازی نمی‌شود.</p>
      <p v-if="historyError" role="alert" class="dzadmin-notice">تاریخچه دریافت نشد؛ Migration 014 و اتصال را بررسی کن.</p>
      <p v-else-if="!loading && !events.length" class="dzadmin-note">رویدادی ثبت نشده است.</p>
      <div v-else-if="events.length" class="dzadmin-table-wrap">
        <table class="dzadmin-table min-w-[560px]">
          <thead><tr><th scope="col">سفارش</th><th scope="col">رویداد</th><th scope="col">تعداد</th><th scope="col">زمان</th></tr></thead>
          <tbody>
            <tr v-for="event in events" :key="event.id">
              <td><NuxtLink :to="'/admin/orders/' + event.order_id">#{{ event.order_number }}</NuxtLink></td>
              <td>{{ labels[event.event_type] }}</td>
              <td>{{ event.held_units }}</td>
              <td><time :datetime="event.created_at">{{ new Date(event.created_at).toLocaleString('fa-IR') }}</time></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </AdminShell>
</template>
