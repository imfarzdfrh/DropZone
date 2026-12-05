<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { adminOrderDate, adminOrderLabels, adminToman, type AdminOrderListResponse, type AdminOrderRow } from '~/utils/adminOrders'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'سفارش‌های فروشگاه | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })
const api = useCommerceApi()
const status = ref('')
const search = ref('')
const page = ref(1)
const rows = ref<AdminOrderRow[]>([])
const pagination = ref<AdminOrderListResponse['pagination']>({ page: 1, limit: 15, total: 0, totalPages: 0 })
const loading = ref(false)
const error = ref('')
let requestNumber = 0

async function load() {
  const request = ++requestNumber
  loading.value = true
  error.value = ''
  try {
    const result = await api.fetch<AdminOrderListResponse>(api.endpoint('/api/v1/admin/orders'), {
      query: { status: status.value, q: search.value.trim(), page: page.value },
    })
    if (request !== requestNumber) return
    rows.value = result.data
    pagination.value = result.pagination
  } catch {
    if (request !== requestNumber) return
    rows.value = []
    pagination.value = { page: page.value, limit: 15, total: 0, totalPages: 0 }
    error.value = 'دریافت سفارش‌ها ناموفق بود. اتصال یا نشست مدیریت را بررسی و دوباره تلاش کنید.'
  } finally {
    if (request === requestNumber) loading.value = false
  }
}
function filter() { page.value = 1; void load() }
function move(delta: number) {
  const next = page.value + delta
  if (loading.value || next < 1 || next > pagination.value.totalPages) return
  page.value = next
  void load()
}
onMounted(() => { void load() })
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">ORDERS / 03</p>
        <h1 class="dzadmin-heading">سفارش‌های فروشگاه</h1>
        <p class="dzadmin-description">مشاهده سفارش‌های ثبت‌شده در دیتابیس، بدون تغییر وضعیت پرداخت یا موجودی.</p>
      </div>
      <div class="dzadmin-actions">
        <Button to="/admin/orders/reservations" class="dzadmin-button" variant="secondary" size="sm">پایش رزرو موجودی</Button>
        <Button to="/admin/orders/payment-reconciliation" class="dzadmin-button" variant="secondary" size="sm">تطبیق پرداخت آزمایشی</Button>
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="loading" @click="load">به‌روزرسانی فهرست</Button>
      </div>
    </div>

    <section class="dzadmin-card">
      <p class="dzadmin-order-warning" role="note">
        <StoreIcon name="shield" :size="18" />
        این بخش فقط خواندنی است. وضعیت «پرداخت‌شده» از رکورد سفارش می‌آید و به‌تنهایی رسید یا تأیید درگاه محسوب نمی‌شود.
      </p>
      <form class="dzadmin-toolbar" @submit.prevent="filter">
        <input
          v-model="search" class="dzadmin-search" type="search" maxlength="100"
          placeholder="شماره سفارش یا ایمیل مشتری" aria-label="جستجوی سفارش"
          autocomplete="off">
        <select v-model="status" aria-label="فیلتر وضعیت سفارش" @change="filter">
          <option value="">همه وضعیت‌ها</option>
          <option v-for="(label, value) in adminOrderLabels" :key="value" :value="value">{{ label }}</option>
        </select>
        <Button class="dzadmin-button" variant="secondary" size="sm" type="submit" :disabled="loading">اعمال فیلتر</Button>
      </form>

      <p class="dzadmin-note" aria-live="polite">
        {{ loading ? 'در حال دریافت اطلاعات…' : error ? 'نتیجه نامشخص' : pagination.total + ' سفارش با فیلتر فعلی' }}
      </p>
      <p v-if="error" class="dzadmin-notice" role="alert">
        {{ error }}
        <Button type="button" class="dzadmin-button" variant="ghost" size="sm" @click="load">تلاش دوباره</Button>
      </p>

      <div v-if="!error" class="dzadmin-table-wrap" :aria-busy="loading">
        <table class="dzadmin-table dzadmin-orders-table">
          <thead><tr>
            <th scope="col">شماره</th>
            <th scope="col">مشتری</th>
            <th scope="col">تاریخ ثبت</th>
            <th scope="col">اقلام</th>
            <th scope="col">مبلغ</th>
            <th scope="col">وضعیت</th>
            <th scope="col">جزئیات</th>
          </tr></thead>
          <tbody>
            <tr v-for="order in rows" :key="order.id">
              <td><bdi>#{{ order.order_number }}</bdi></td>
              <td>
                <strong>{{ order.customer_name || 'بدون نام' }}</strong>
                <small class="dzadmin-order-email" dir="ltr">{{ order.customer_email || '—' }}</small>
              </td>
              <td><time :datetime="order.created_at">{{ adminOrderDate(order.created_at) }}</time></td>
              <td>{{ order.item_count.toLocaleString('fa-IR') }}</td>
              <td><strong>{{ adminToman(order.total_toman) }}</strong></td>
              <td><span class="dzadmin-badge" :class="'dz-order-' + order.status">{{ adminOrderLabels[order.status] || 'نامشخص' }}</span></td>
              <td><NuxtLink :to="'/admin/orders/' + order.id" :aria-label="'جزئیات سفارش شماره ' + order.order_number">مشاهده</NuxtLink></td>
            </tr>
          </tbody>
        </table>
        <p v-if="!loading && !rows.length" class="dzadmin-empty">
          سفارشی با این فیلتر پیدا نشد. ثبت سفارش آنلاین هنوز فعال نشده است.
        </p>
      </div>
      <nav v-if="!error && pagination.totalPages > 1" class="dzadmin-actions dzadmin-order-pages" aria-label="صفحه‌های سفارش">
        <Button type="button" class="dzadmin-button" variant="ghost" size="sm" :disabled="loading || page <= 1" @click="move(-1)">صفحه قبل</Button>
        <span class="dzadmin-note">صفحه {{ page.toLocaleString('fa-IR') }} از {{ pagination.totalPages.toLocaleString('fa-IR') }}</span>
        <Button type="button" class="dzadmin-button" variant="ghost" size="sm" :disabled="loading || page >= pagination.totalPages" @click="move(1)">صفحه بعد</Button>
      </nav>
    </section>
  </AdminShell>
</template>

<style scoped>
.dzadmin-order-warning { display:flex;align-items:flex-start;gap:10px;border:1px solid var(--color-primary-shade-60);background:color-mix(in srgb, var(--color-primary-shade-45) 15.69%, transparent);color:var(--color-primary-tint-75);border-radius:12px;padding:13px;margin:0 0 20px;line-height:1.9;font-size:12px; }
.dzadmin-orders-table { min-width:820px; }
.dzadmin-orders-table strong { display:block;font-size:13px; }
.dzadmin-order-email { display:block;max-width:235px;overflow-wrap:anywhere;text-align:right;color:var(--color-info-shade-90);margin-top:6px; }
.dzadmin-orders-table time { white-space:nowrap; }
.dzadmin-order-pages { justify-content:space-between;margin-top:22px; }
.dz-order-paid,.dz-order-delivered { color:var(--color-success-tint-75);border-color:var(--color-success-shade-60);background:color-mix(in srgb, var(--color-success-shade-30) 31.37%, transparent); }
.dz-order-pending_payment { color:var(--color-primary-tint-75);border-color:var(--color-primary-shade-60);background:color-mix(in srgb, var(--color-primary-shade-30) 31.37%, transparent); }
.dz-order-cancelled,.dz-order-refunded { color:var(--color-danger-tint-50);border-color:var(--color-danger-shade-60);background:color-mix(in srgb, var(--color-danger-shade-15) 31.37%, transparent); }
.dzadmin-orders-table .dzadmin-badge { white-space:nowrap; }
</style>
