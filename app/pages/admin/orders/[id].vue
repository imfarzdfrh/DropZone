<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { adminOrderDate, adminOrderLabels, adminToman, type AdminOrderDetailResponse } from '~/utils/adminOrders'

definePageMeta({ layout: false, middleware: ['commerce-admin'] })
useHead({ title: 'جزئیات سفارش | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })
const api = useCommerceApi()
const sandboxOrdersEnabled = String(useRuntimeConfig().public.sandboxCheckoutEnabled) === 'true'
const route = useRoute()
const order = ref<AdminOrderDetailResponse['data'] | null>(null)
const loading = ref(false)
const error = ref('')
async function load() {
  loading.value = true
  error.value = ''
  try {
    const result = await api.fetch<AdminOrderDetailResponse>(
      api.endpoint('/api/v1/admin/orders/' + encodeURIComponent(String(route.params.id || ''))),
    )
    order.value = result.data
  } catch {
    order.value = null
    error.value = 'این سفارش پیدا نشد یا دسترسی به اطلاعات آن ممکن نیست.'
  } finally { loading.value = false }
}
onMounted(() => { void load() })
</script>

<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">ORDER DETAILS / READ ONLY</p>
        <h1 class="dzadmin-heading">جزئیات سفارش <bdi v-if="order">#{{ order.order_number }}</bdi></h1>
        <p class="dzadmin-description">اقلام و مبالغ ذخیره‌شده هنگام ثبت سفارش؛ فقط جهت بررسی مدیر.</p>
      </div>
      <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/orders">بازگشت به سفارش‌ها</Button>
    </div>

    <p v-if="loading" class="dzadmin-card" role="status">در حال بارگذاری جزئیات سفارش…</p>
    <div v-else-if="error" class="dzadmin-card">
      <p class="dzadmin-notice" role="alert">{{ error }}</p>
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" @click="load">تلاش دوباره</Button>
    </div>
    <template v-else-if="order">
      <section class="dzadmin-card dzadmin-order-meta" aria-label="وضعیت و اطلاعات سفارش">
        <div>
          <span class="dzadmin-note">وضعیت ثبت‌شده</span>
          <strong class="dzadmin-order-current">{{ adminOrderLabels[order.status] || 'نامشخص' }}</strong>
        </div>
        <div>
          <span class="dzadmin-note">تاریخ ثبت</span>
          <strong><time :datetime="order.created_at">{{ adminOrderDate(order.created_at) }}</time></strong>
        </div>
        <div>
          <span class="dzadmin-note">آخرین تغییر</span>
          <strong><time :datetime="order.updated_at">{{ adminOrderDate(order.updated_at) }}</time></strong>
        </div>
      </section>

      <div class="dzadmin-spacer" />
      <div class="dzadmin-split">
        <section class="dzadmin-card">
          <h2>محصولات سفارش</h2>
          <div class="dzadmin-table-wrap">
            <table class="dzadmin-table dzadmin-order-lines">
              <thead><tr><th scope="col">نام / SKU</th><th scope="col">تعداد</th><th scope="col">قیمت واحد</th><th scope="col">جمع</th></tr></thead>
              <tbody>
                <tr v-for="(line, index) in order.items" :key="line.sku + index">
                  <td><strong>{{ line.title }}</strong><small class="dzadmin-line-sku" dir="ltr">{{ line.sku }}</small></td>
                  <td>{{ line.quantity.toLocaleString('fa-IR') }}</td>
                  <td>{{ adminToman(line.unit_price_toman) }}</td>
                  <td>{{ adminToman(line.line_total_toman) }}</td>
                </tr>
              </tbody>
            </table>
            <p v-if="!order.items.length" class="dzadmin-empty">برای این سفارش قلمی ثبت نشده است.</p>
          </div>
        </section>
        <div class="dzadmin-order-side">
          <section class="dzadmin-card">
            <h2>مشتری</h2>
            <dl class="dzadmin-order-facts">
              <div><dt>نام</dt><dd>{{ order.customer.name || 'ثبت نشده' }}</dd></div>
              <div><dt>ایمیل</dt><dd dir="ltr">{{ order.customer.email || 'ثبت نشده' }}</dd></div>
              <div><dt>تلفن</dt><dd dir="ltr">{{ order.customer.phone || 'ثبت نشده' }}</dd></div>
            </dl>
          </section>
          <section class="dzadmin-card">
            <h2>مبالغ (تومان)</h2>
            <dl class="dzadmin-order-facts">
              <div><dt>جمع اقلام</dt><dd>{{ adminToman(order.subtotal_toman) }}</dd></div>
              <div><dt>هزینه ارسال</dt><dd>{{ adminToman(order.shipping_toman) }}</dd></div>
              <div><dt>تخفیف</dt><dd>{{ adminToman(order.discount_toman) }}</dd></div>
              <div class="total"><dt>مجموع ثبت‌شده</dt><dd>{{ adminToman(order.total_toman) }}</dd></div>
            </dl>
          </section>
        </div>
      </div>
      <div v-if="sandboxOrdersEnabled" class="dzadmin-spacer" />
      <AdminSandboxShippingQuote v-if="sandboxOrdersEnabled && order" :order-id="order.id" />
      <AdminFulfillmentPlan :key="order.id" :order-id="order.id" />
      <AdminFulfillmentRehearsal :key="'rehearsal:'+order.id" :order-id="order.id" />
      <AdminSyntheticLicenses :key="'licenses:'+order.id" :order-id="order.id" />
      <AdminShipmentRehearsal :key="'shipment:'+order.id" :order-id="order.id" />
      <OperationalReturnRehearsal :key="'return:'+order.id" :order-id="order.id" admin />
      <p class="dzadmin-order-lock" role="note">
        هیچ دکمه‌ای برای تأیید پرداخت، تغییر وضعیت سفارش، رزرو موجودی یا ارسال کالا در این مرحله وجود ندارد.
        وضعیت ذخیره‌شده به‌تنهایی تأیید بانکی نیست.
      </p>
    </template>
  </AdminShell>
</template>

<style scoped>
.dzadmin-order-meta { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:17px; }
.dzadmin-order-meta > div { display:grid;gap:8px;min-width:0; }
.dzadmin-order-meta strong { overflow-wrap:anywhere; }
.dzadmin-order-current { color:var(--color-primary-tint-75); }
.dzadmin-order-side { display:grid;gap:18px; }
.dzadmin-order-facts { display:grid;gap:11px;margin:0; }
.dzadmin-order-facts div { display:flex;justify-content:space-between;gap:15px;align-items:baseline;border-bottom:1px solid var(--color-raised);padding-bottom:10px; }
.dzadmin-order-facts dt { color:var(--color-muted);font-size:12px;flex-shrink:0; }
.dzadmin-order-facts dd { margin:0;text-align:left;overflow-wrap:anywhere;font-size:13px; }
.dzadmin-order-facts .total { border:0;font-weight:800;color:var(--color-primary-tint-50); }
.dzadmin-order-lines { min-width:570px; }
.dzadmin-line-sku { display:block;color:var(--color-neutral-80);margin-top:7px;text-align:right; }
.dzadmin-order-lock { border:1px solid var(--color-primary-shade-60);border-radius:12px;background:color-mix(in srgb, var(--color-primary-shade-45) 14.12%, transparent);padding:15px;color:var(--color-primary-tint-75);line-height:1.9;margin-top:20px;font-size:12px; }
@media(max-width:750px){.dzadmin-order-meta{grid-template-columns:1fr}.dzadmin-order-facts{gap:14px}}
</style>
