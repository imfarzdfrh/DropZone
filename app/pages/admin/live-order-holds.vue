<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({
  title: 'سلامت رزروهای سفارش | DROPZONE',
  meta: [{ name: 'robots', content: 'noindex,nofollow' }],
})
const api = useCommerceApi()
interface Health {
  held_rows: number
  expired_orders: number
  payment_review_orders: number
  maintenance_enabled: boolean
  public_checkout_enabled: boolean
  note: string
}
interface Sweep {
  examined: number
  cancelled: number
  payment_review_required: number
  skipped: number
  remaining_possible: boolean
}
const health = ref<Health | null>(null)
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const result = ref<Sweep | null>(null)
const note = ref('')
async function load() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.fetch<{ data: Health }>(
      api.endpoint('/api/v1/admin/live-order-holds/health'),
    )
    health.value = response.data
  } catch {
    health.value = null
    error.value = 'جدول Migration 011، اتصال PostgreSQL یا نشست مدیر را بررسی کن. هیچ تغییری انجام نشده است.'
  } finally { loading.value = false }
}
async function sweep() {
  if (busy.value || loading.value || !health.value?.maintenance_enabled ||
    !health.value.expired_orders) return
  if (!window.confirm(
    'فقط رزروهای سفارش بدون پرداخت در حال پردازش آزاد شوند؟ سفارش‌های دارای تراکنش معلق یا تأییدشده برای بررسی دستی حفظ می‌شوند.',
  )) return
  busy.value = true
  error.value = ''
  result.value = null
  note.value = ''
  try {
    const response = await api.fetch<{ data: Sweep }>(
      api.endpoint('/api/v1/admin/live-order-holds/sweep-expired'), {
        method: 'POST',
        body: { confirm: 'expire_unpaid_live_reservations' },
      },
    )
    result.value = response.data
    note.value = 'عملیات فقط روی رزروهای منقضی‌شده فاقد تراکنش معلق یا تأییدشده انجام شد.'
    await load()
  } catch {
    error.value = 'اجرای پاک‌سازی رد شد یا خطای مغایرت موجودی رخ داده است. قبل از تکرار، پرداخت و موجودی را بررسی کن.'
  } finally { busy.value = false }
}
onMounted(() => { void load() })
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">ORDER OPERATIONS / RELEASE GUARD</p>
        <h1 class="dzadmin-heading">سلامت رزروهای سفارش</h1>
        <p class="dzadmin-description">
          بررسی انقضای موجودی رزروشده و جلوگیری از آزادسازی رزرو دارای پرداخت در جریان؛
          زیرساخت سفارش واقعی هنوز برای مشتریان فعال نیست.
        </p>
      </div>
      <div class="dzadmin-actions">
        <NuxtLink class="dzadmin-button ghost" to="/admin/orders">بازگشت به سفارش‌ها</NuxtLink>
        <button type="button" class="dzadmin-button secondary" :disabled="loading || busy" @click="load">تازه‌سازی</button>
      </div>
    </div>
    <section class="dzadmin-card dz-order-health">
      <div class="dz-order-health-warning" role="note">
        <strong>ثبت سفارش و درگاه واقعی همچنان غیرفعال است.</strong>
        این صفحه سفارش جدیدی ایجاد نمی‌کند؛ پرداختی تأیید نمی‌کند و برای سفارش‌های دارای تراکنش معلق موجودی را آزاد نمی‌کند.
      </div>
      <p v-if="loading" role="status" class="dzadmin-note">در حال بررسی وضعیت PostgreSQL...</p>
      <p v-if="error" role="alert" class="dzadmin-notice">{{ error }}</p>
      <template v-if="health">
        <div class="dz-order-health-stats">
          <div><span>ردیف‌های رزرو فعال</span><strong>{{ health.held_rows.toLocaleString('fa-IR') }}</strong></div>
          <div><span>سفارش‌های دارای رزرو منقضی</span><strong>{{ health.expired_orders.toLocaleString('fa-IR') }}</strong></div>
          <div><span>نیازمند تطبیق تراکنش بانکی</span><strong>{{ health.payment_review_orders.toLocaleString('fa-IR') }}</strong></div>
        </div>
        <p class="dzadmin-note">
          عملیات نگهداری:
          <strong>{{ health.maintenance_enabled ? 'مجاز فقط برای مدیر' : 'غیرفعال از سمت سرور' }}</strong>
        </p>
        <p v-if="health.payment_review_orders" class="dz-order-health-warning" role="alert">
          رزروهای دارای پرداخت معلق/تأییدشده نباید خودکار آزاد شوند؛ ابتدا تطبیق تراکنش و وضعیت سفارش لازم است.
        </p>
        <div class="dz-order-health-actions">
          <button class="dzadmin-button primary" type="button"
            :disabled="busy || loading || !health.maintenance_enabled || !health.expired_orders"
            @click="sweep">
            {{ busy ? 'در حال کنترل و آزادسازی...' : 'پاک‌سازی رزروهای منقضی بدون تراکنش' }}
          </button>
          <span class="dzadmin-note">در هر درخواست حداکثر ۳۰ سفارش بررسی می‌شود؛ همه اقدامات در لاگ غیرقابل‌ویرایش دیتابیس ثبت می‌شوند.</span>
        </div>
      </template>
      <p v-if="note" class="dzadmin-success" role="status">{{ note }}</p>
      <div v-if="result" class="dz-order-health-stats" role="status">
        <div><span>بررسی‌شده</span><strong>{{ result.examined }}</strong></div>
        <div><span>لغو و آزادشده</span><strong>{{ result.cancelled }}</strong></div>
        <div><span>دارای پرداخت نیازمند بررسی</span><strong>{{ result.payment_review_required }}</strong></div>
      </div>
    </section>
  </AdminShell>
</template>

<style scoped>
.dz-order-health{display:grid;gap:18px}
.dz-order-health-warning{border:1px solid #997a52;background:#89653719;border-radius:12px;padding:16px 18px;color:#eed3ad;font-size:13px;line-height:1.9}
.dz-order-health-warning strong{color:#ffdb9d}
.dz-order-health-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.dz-order-health-stats>div{display:grid;gap:14px;border:1px solid #365469;background:linear-gradient(140deg,#132333,#1b2938);border-radius:14px;padding:19px}
.dz-order-health-stats span{color:#a8bfcb;font-size:12px;line-height:1.7}
.dz-order-health-stats strong{font-size:27px;color:#a8f2e3}
.dz-order-health-actions{display:flex;gap:15px;align-items:center;flex-wrap:wrap}
.dz-order-health-actions .dzadmin-note{flex:1 1 260px;line-height:1.8}
@media(max-width:680px){.dz-order-health-stats{grid-template-columns:1fr}}
</style>
