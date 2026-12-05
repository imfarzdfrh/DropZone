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
        <NuxtLink to="/admin/orders/reservations" class="dzadmin-button secondary">پایش رزرو موجودی</NuxtLink>
        <NuxtLink to="/admin/orders/payment-reconciliation" class="dzadmin-button secondary">تطبیق پرداخت آزمایشی</NuxtLink>
      <button type="button" class="dzadmin-button secondary" :disabled="loading" @click="load">به‌روزرسانی فهرست</button>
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
        <button class="dzadmin-button secondary" type="submit" :disabled="loading">اعمال فیلتر</button>
      </form>

      <p class="dzadmin-note" aria-live="polite">
        {{ loading ? 'در حال دریافت اطلاعات…' : error ? 'نتیجه نامشخص' : pagination.total + ' سفارش با فیلتر فعلی' }}
      </p>
      <p v-if="error" class="dzadmin-notice" role="alert">
        {{ error }}
        <button type="button" class="dzadmin-button ghost" @click="load">تلاش دوباره</button>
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
        <button type="button" class="dzadmin-button ghost" :disabled="loading || page <= 1" @click="move(-1)">صفحه قبل</button>
        <span class="dzadmin-note">صفحه {{ page.toLocaleString('fa-IR') }} از {{ pagination.totalPages.toLocaleString('fa-IR') }}</span>
        <button type="button" class="dzadmin-button ghost" :disabled="loading || page >= pagination.totalPages" @click="move(1)">صفحه بعد</button>
      </nav>
    </section>
  </AdminShell>
</template>

<style scoped>
.dzadmin-order-warning { display:flex;align-items:flex-start;gap:10px;border:1px solid #856b42;background:#65492828;color:#ffe0a8;border-radius:12px;padding:13px;margin:0 0 20px;line-height:1.9;font-size:12px; }
.dzadmin-orders-table { min-width:820px; }
.dzadmin-orders-table strong { display:block;font-size:13px; }
.dzadmin-order-email { display:block;max-width:235px;overflow-wrap:anywhere;text-align:right;color:#95a4b7;margin-top:6px; }
.dzadmin-orders-table time { white-space:nowrap; }
.dzadmin-order-pages { justify-content:space-between;margin-top:22px; }
.dz-order-paid,.dz-order-delivered { color:#96ebc9;border-color:#397968;background:#18483850; }
.dz-order-pending_payment { color:#ffd48f;border-color:#806139;background:#583c2050; }
.dz-order-cancelled,.dz-order-refunded { color:#ffb4b4;border-color:#8a5151;background:#4a202050; }
.dzadmin-orders-table .dzadmin-badge { white-space:nowrap; }
</style>
