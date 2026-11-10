<script setup lang="ts">
const { locale } = useLocale();
const L = (en: string, fa: string) => (locale.value === 'fa' ? fa : en);
const account = useAccount();
const orders = useCustomerOrders();
const expandedOrder = ref('');

function amount(value: string) {
  try {
    return BigInt(value).toLocaleString(locale.value === 'fa' ? 'fa-IR' : 'en-US');
  } catch {
    return '—';
  }
}
function statusText(status: string) {
  const labels: Record<string, [string, string]> = {
    pending_payment: ['Awaiting payment', 'در انتظار پرداخت'],
    paid: ['Paid', 'پرداخت‌شده'],
    fulfilling: ['Preparing', 'در حال آماده‌سازی'],
    shipped: ['Shipped', 'ارسال‌شده'],
    delivered: ['Delivered', 'تحویل‌شده'],
    cancelled: ['Cancelled', 'لغوشده'],
    refunded: ['Refunded', 'بازپرداخت‌شده'],
  };
  const label = labels[status] || ['Unknown', 'نامشخص'];
  return locale.value === 'fa' ? label[1] : label[0];
}
function toggleDetails(id: string) {
  expandedOrder.value = expandedOrder.value === id ? '' : id;
}
// A detail panel from a prior page must not remain expanded on the next page.
watch(() => orders.data.value?.pagination.page, () => { expandedOrder.value = ''; });

useSeoMeta({
  title: () => L('My orders | DropZone', 'سفارش‌های من | دراپ‌زون'),
  description: () => L('Order history and future order tracking.', 'تاریخچه خرید و پیگیری سفارش‌ها در دراپ‌زون.'),
  robots: 'noindex,nofollow',
});
</script>

<template>
  <AccountShell>
    <div class="dz-orders-v2">
      <header class="dz-orders-v2-hero dz-dash-card">
        <div>
          <span class="dz-dash-overline"><StoreIcon name="package" :size="17" /> {{ L('ORDER CENTER', 'مرکز سفارش‌ها') }}</span>
          <h2>{{ L('Purchase history', 'تاریخچه خریدها') }}</h2>
          <p>{{ L('A dedicated home for order status, order details and completed purchases.', 'محلی برای مشاهده وضعیت سفارش، جزئیات خرید و سفارش‌های تکمیل‌شده.') }}</p>
          <span class="dz-orders-v2-label"><StoreIcon name="shield" :size="15" /> {{ account.isReal
            ? L('Read-only history · checkout still disabled', 'تاریخچه واقعی · پرداخت آنلاین هنوز غیرفعال')
            : L('Real orders not enabled yet', 'ثبت سفارش واقعی هنوز فعال نیست') }}</span>
        </div>
        <div class="dz-orders-v2-visual" aria-hidden="true">
          <StoreIcon name="package" :size="66" />
          <span>ORDER / 001</span>
        </div>
      </header>

      <section class="dz-orders-v2-stats" :aria-label="L('Order overview', 'خلاصه سفارش‌ها')">
        <article class="dz-dash-card"><StoreIcon name="package" :size="22" /><div><span>{{ L('All orders', 'تمام سفارش‌ها') }}</span><strong>{{ !account.isReal ? '0' : orders.loading.value && !orders.data.value ? '…' : orders.data.value?.summary.total ?? '—' }}</strong></div></article>
        <article class="dz-dash-card"><StoreIcon name="truck" :size="22" /><div><span>{{ L('In progress', 'در حال انجام') }}</span><strong>{{ !account.isReal ? '0' : orders.loading.value && !orders.data.value ? '…' : orders.data.value?.summary.in_progress ?? '—' }}</strong></div></article>
        <article class="dz-dash-card"><StoreIcon name="check" :size="22" /><div><span>{{ L('Completed', 'تکمیل‌شده') }}</span><strong>{{ !account.isReal ? '0' : orders.loading.value && !orders.data.value ? '…' : orders.data.value?.summary.completed ?? '—' }}</strong></div></article>
      </section>

      <section
        v-if="account.isReal && orders.loading.value && !orders.data.value"
        class="dz-dash-card dz-orders-v2-empty" role="status" aria-live="polite">
        <span class="dz-orders-v2-empty-symbol"><StoreIcon name="package" :size="32" /></span>
        <h3>{{ L('Loading your orders…', 'در حال دریافت سفارش‌های شما…') }}</h3>
      </section>

      <section
        v-else-if="account.isReal && orders.error.value"
        class="dz-dash-card dz-orders-v2-empty" role="alert">
        <span class="dz-orders-v2-empty-symbol"><StoreIcon name="shield" :size="32" /></span>
        <h3>{{ L('Could not load order history', 'دریافت تاریخچه سفارش‌ها انجام نشد') }}</h3>
        <p>{{ L('Your orders have not been changed. Check the connection and retry.', 'سفارش‌های شما تغییری نکرده‌اند. اتصال را بررسی و دوباره تلاش کنید.') }}</p>
        <button
          type="button" class="dz-dash-primary dz-orders-v2-retry"
          @click="orders.refresh(orders.data.value?.pagination.page || 1)">
          {{ L('Try again', 'تلاش دوباره') }}
        </button>
      </section>

      <section
        v-else-if="account.isReal && orders.data.value?.data.length"
        class="dz-dash-card dz-orders-v2-history" :aria-label="L('Order list', 'فهرست سفارش‌ها')">
        <div class="dz-dash-panel-header">
          <div>
            <span class="dz-dash-overline">{{ L('SAVED IN YOUR ACCOUNT', 'ثبت‌شده در حساب شما') }}</span>
            <h3>{{ L('Your orders', 'سفارش‌های شما') }}</h3>
          </div>
        </div>
        <p v-if="orders.loading.value" class="dz-orders-v2-update-status" role="status" aria-live="polite">
          {{ L('Updating order history…', 'در حال به‌روزرسانی تاریخچه سفارش‌ها…') }}
        </p>
        <div class="dz-orders-v2-list" :aria-busy="orders.loading.value">
          <article
            v-for="order in orders.data.value.data" :key="order.id"
            class="dz-orders-v2-order">
            <div class="dz-orders-v2-order-head">
              <div class="dz-orders-v2-order-heading">
                <strong>{{ L('Order #', 'سفارش شماره ') }}{{ order.order_number }}</strong>
                <time :datetime="order.created_at">
                  {{ new Date(order.created_at).toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-US', { timeZone: 'UTC' }) }}
                </time>
              </div>
              <span class="dz-orders-v2-status" :data-status="order.status">
                {{ statusText(order.status) }}
              </span>
            </div>
            <div class="dz-orders-v2-order-bottom">
              <span>{{ L('Total', 'مبلغ کل') }}:
                <b dir="ltr">{{ amount(order.total_toman) }} {{ L('toman', 'تومان') }}</b>
              </span>
              <button
                type="button" class="dz-dash-secondary dz-orders-v2-details-trigger"
                :aria-expanded="expandedOrder === order.id"
                :aria-controls="'dz-order-details-' + order.id"
                :aria-label="(expandedOrder === order.id
                  ? L('Hide details for order #', 'بستن جزئیات سفارش شماره ')
                  : L('View details for order #', 'مشاهده جزئیات سفارش شماره ')) + order.order_number"
                @click="toggleDetails(order.id)">
                {{ expandedOrder === order.id ? L('Hide details', 'بستن جزئیات') : L('View details', 'مشاهده جزئیات') }}
              </button>
            </div>
            <div v-show="expandedOrder === order.id" :id="'dz-order-details-' + order.id" class="dz-orders-v2-detail">
              <p v-if="order.status === 'pending_payment'" class="dz-orders-v2-payment-note">
                {{ L('Payment has not been confirmed. This is not a completed purchase.', 'پرداخت این سفارش تأیید نشده و خرید تکمیل‌شده محسوب نمی‌شود.') }}
              </p>
              <div v-for="(line, index) in order.items" :key="index" class="dz-orders-v2-line">
                <div>
                  <strong>{{ line.title }}</strong>
                  <small dir="ltr">{{ line.sku }} · ×{{ line.quantity }}</small>
                </div>
                <span dir="ltr">{{ amount(line.line_total_toman) }} {{ L('toman', 'تومان') }}</span>
              </div>
              <div class="dz-orders-v2-total-line">
                <span>{{ L('Subtotal', 'جمع اقلام') }}</span>
                <span dir="ltr">{{ amount(order.subtotal_toman) }} {{ L('toman', 'تومان') }}</span>
              </div>
              <div class="dz-orders-v2-total-line">
                <span>{{ L('Shipping', 'هزینه ارسال') }}</span>
                <span dir="ltr">{{ amount(order.shipping_toman) }} {{ L('toman', 'تومان') }}</span>
              </div>
              <div class="dz-orders-v2-total-line">
                <span>{{ L('Discount', 'تخفیف') }}</span>
                <span dir="ltr">{{ amount(order.discount_toman) }} {{ L('toman', 'تومان') }}</span>
              </div>
            </div>
          </article>
        </div>
        <nav
          v-if="orders.data.value.pagination.totalPages > 1"
          class="dz-orders-v2-pagination" :aria-label="L('Order pages', 'صفحه‌های سفارش')">
          <button
            type="button" class="dz-dash-secondary"
            :disabled="orders.loading.value || orders.data.value.pagination.page <= 1"
            @click="orders.refresh(orders.data.value.pagination.page - 1)">
            {{ L('Previous', 'قبلی') }}
          </button>
          <span>{{ orders.data.value.pagination.page }} / {{ orders.data.value.pagination.totalPages }}</span>
          <button
            type="button" class="dz-dash-secondary"
            :disabled="orders.loading.value || orders.data.value.pagination.page >= orders.data.value.pagination.totalPages"
            @click="orders.refresh(orders.data.value.pagination.page + 1)">
            {{ L('Next', 'بعدی') }}
          </button>
        </nav>
      </section>

      <section v-else class="dz-dash-card dz-orders-v2-empty">
        <div class="dz-orders-v2-empty-symbol"><StoreIcon name="cart" :size="35" /></div>
        <span class="dz-dash-overline">{{ L('NOTHING HERE YET', 'فعلاً سفارشی وجود نداره') }}</span>
        <h3>{{ account.isReal
          ? L('No orders in your account yet', 'هنوز سفارشی در حساب شما ثبت نشده')
          : L('Your first real order will appear here', 'اولین سفارش واقعیت اینجا نمایش داده می‌شه') }}</h3>
        <p>{{ account.isReal
          ? L('This is your server-backed order history. Checkout is disabled until verified payment is launched; no orders have been recorded for you.', 'این صفحه تاریخچه واقعی ذخیره‌شده در سرور را نشان می‌دهد. پرداخت آنلاین تا آماده‌شدن درگاه تأییدشده غیرفعال است و هنوز سفارشی برای شما ثبت نشده.')
          : L('Online checkout and server-side orders are still being prepared. We will only show a purchase after it has been placed and confirmed by the store — no simulated orders.', 'تسویه‌حساب آنلاین و سیستم ثبت سفارش سمت سرور در حال آماده‌سازی هستن. فقط خریدهای واقعاً ثبت و تأییدشده نمایش داده می‌شن؛ سفارش نمایشی به‌عنوان خرید واقعی نشون نمی‌دیم.') }}</p>
        <div class="dz-orders-v2-actions">
          <NuxtLink class="dz-dash-primary" to="/shop"><StoreIcon name="cart" :size="18" /> {{ L('Discover products', 'مشاهده فروشگاه') }}</NuxtLink>
          <NuxtLink class="dz-dash-secondary" to="/support"><StoreIcon name="help" :size="18" /> {{ L('Get help', 'راهنمایی و پشتیبانی') }}</NuxtLink>
        </div>
      </section>

      <section class="dz-dash-card dz-orders-v2-process">
        <div class="dz-dash-panel-header">
          <div>
            <span class="dz-dash-overline">{{ L('COMING WITH LIVE ORDERS', 'پس از فعال‌سازی سفارش‌ها') }}</span>
            <h3>{{ L('How order tracking will work', 'روند پیگیری سفارش چطور خواهد بود؟') }}</h3>
          </div>
        </div>
        <div class="dz-orders-v2-steps">
          <div><span><StoreIcon name="card" :size="22" /></span><strong>{{ L('Order confirmed', 'تأیید سفارش') }}</strong><p>{{ L('View purchased items, totals and order ID.', 'مشاهده اقلام، مبلغ و شماره سفارش.') }}</p></div>
          <div><span><StoreIcon name="package" :size="22" /></span><strong>{{ L('Preparing the order', 'آماده‌سازی سفارش') }}</strong><p>{{ L('Follow preparation and fulfillment status.', 'پیگیری مراحل آماده‌سازی و تحویل.') }}</p></div>
          <div><span><StoreIcon name="check" :size="22" /></span><strong>{{ L('Order completed', 'تکمیل سفارش') }}</strong><p>{{ L('Review completed purchases and access support.', 'مشاهده خریدهای تکمیل‌شده و پشتیبانی.') }}</p></div>
        </div>
      </section>
    </div>
  </AccountShell>
</template>

<style scoped>
.dz-orders-v2 { display: grid; gap: 20px; }
.dz-orders-v2-hero { min-height: 230px; display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: clamp(22px, 3.4vw, 36px); overflow: hidden; background: radial-gradient(ellipse at 88% 20%, #ed85382b, transparent 50%), linear-gradient(130deg, #253346, #101c2a); border-color: #72533f; }
.dz-orders-v2-hero h2 { font-size: clamp(27px, 3vw, 39px); margin: 14px 0 10px; font-weight: 850; }
.dz-orders-v2-hero p { color: #b9c8d7; font-size: 14px; line-height: 1.8; max-width: 580px; margin: 0; }
.dz-orders-v2-label { display: inline-flex; align-items: center; gap: 7px; margin-top: 22px; color: #ffd3a9; border: 1px solid #c38a4c63; border-radius: 999px; background: #e8873624; padding: 7px 12px; font-size: 11px; font-weight: 800; }
.dz-orders-v2-visual { display: grid; justify-items: center; gap: 15px; flex: 0 0 175px; transform: rotate(-9deg); color: #ffc18d; padding: 30px 10px; border: 1px solid #c77b485a; background: #f2994511; border-radius: 16px; }
.dz-orders-v2-visual span { color: #aebdd2; font: 800 11px ui-monospace, monospace; letter-spacing: .13em; }
.dz-orders-v2-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.dz-orders-v2-stats article { display: flex; gap: 16px; align-items: center; min-height: 105px; padding: 22px; }
.dz-orders-v2-stats svg { color: #ffb477; flex-shrink: 0; }
.dz-orders-v2-stats article div { display: grid; gap: 6px; }
.dz-orders-v2-stats span { color: #a1b4c6; font-size: 12px; }
.dz-orders-v2-stats strong { font-size: 26px; line-height: 1; }
.dz-orders-v2-empty { display: grid; justify-items: center; padding: clamp(30px, 5vw, 55px) 24px; text-align: center; }
.dz-orders-v2-empty-symbol { display: grid; place-items: center; width: 76px; height: 76px; border: 1px solid #a56b406b; border-radius: 24px; background: #f59a421a; color: #ffb77b; margin-bottom: 24px; }
.dz-orders-v2-empty h3 { font-size: clamp(19px, 2vw, 25px); margin: 13px 0 8px; }
.dz-orders-v2-empty p { color: #a7b9cd; max-width: 580px; font-size: 13px; line-height: 2; margin: 0; }
.dz-orders-v2-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; margin-top: 24px; }
.dz-orders-v2-process { padding: 27px; }
.dz-orders-v2-process h3 { font-size: 20px; font-weight: 850; margin: 8px 0 0; }
.dz-orders-v2-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 15px; }
.dz-orders-v2-steps > div { padding: 18px; border: 1px solid #304358; border-radius: 12px; background: #0f1a29; }
.dz-orders-v2-steps > div > span { color: #ffb379; }
.dz-orders-v2-steps strong { display: block; font-size: 13px; margin: 11px 0 5px; }
.dz-orders-v2-steps p { margin: 0; color: #91a5bc; font-size: 12px; line-height: 1.8; }
@media(max-width: 740px) {
  .dz-orders-v2-visual { display: none; }
  .dz-orders-v2-steps { grid-template-columns: 1fr; }
}
@media(max-width: 500px) {
  .dz-orders-v2-stats { grid-template-columns: 1fr 1fr; gap: 9px; }
  .dz-orders-v2-stats article { padding: 15px; min-height: 88px; }
  .dz-orders-v2-stats article:last-child { grid-column: 1 / -1; }
  .dz-orders-v2-empty { padding: 28px 16px; }
  .dz-orders-v2-actions { width: 100%; }
  .dz-orders-v2-actions a { flex: 1 1 160px; }
}

.dz-orders-v2-history { padding: clamp(16px, 2.8vw, 27px); }
.dz-orders-v2-history h3 { font-size: 20px; margin: 6px 0 0; }
.dz-orders-v2-list { display: grid; gap: 12px; margin-top: 20px; }
.dz-orders-v2-order { padding: clamp(14px, 2vw, 22px); border-radius: 14px; border: 1px solid #33485d; background: #111f2f; }
.dz-orders-v2-order-head, .dz-orders-v2-order-bottom { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
.dz-orders-v2-order-heading { display: grid; gap: 6px; }
.dz-orders-v2-order-heading strong { font-size: 16px; }
.dz-orders-v2-order-heading time { color: #a8bbd0; font-size: 12px; }
.dz-orders-v2-order-bottom { margin-top: 17px; }
.dz-orders-v2-order-bottom > span { color: #a8bbd0; font-size: 13px; }
.dz-orders-v2-order-bottom b { color: #ffd09e; font-weight: 750; }
.dz-orders-v2-status { border: 1px solid #68513c; background: #6d482c30; border-radius: 999px; color: #ffd1a4; padding: 7px 12px; font-size: 12px; font-weight: 750; }
.dz-orders-v2-status[data-status="delivered"], .dz-orders-v2-status[data-status="paid"] { color: #9be7ce; border-color: #3c7d70; background: #1655483a; }
.dz-orders-v2-status[data-status="cancelled"], .dz-orders-v2-status[data-status="refunded"] { color: #e5b7bd; border-color: #74505c; background: #6e3b4933; }
.dz-orders-v2-detail { margin-top: 18px; padding-top: 16px; border-top: 1px solid #34485c; display: grid; gap: 12px; }
.dz-orders-v2-payment-note { margin: 0 0 3px; font-size: 13px; color: #ffd39e; }
.dz-orders-v2-line, .dz-orders-v2-total-line { display: flex; justify-content: space-between; gap: 15px; align-items: center; }
.dz-orders-v2-line > div { display: grid; gap: 5px; min-width: 0; }
.dz-orders-v2-line strong { font-size: 13px; overflow-wrap: anywhere; }
.dz-orders-v2-line small { color: #99adc3; font-size: 11px; }
.dz-orders-v2-line > span, .dz-orders-v2-total-line > span:last-child { color: #dfebf8; font-size: 12px; overflow-wrap: anywhere; text-align: end; }
.dz-orders-v2-total-line { color: #a8bbd0; font-size: 12px; }
.dz-orders-v2-pagination { display: flex; justify-content: center; align-items: center; flex-wrap: wrap; gap: 14px; margin-top: 22px; }
.dz-orders-v2-pagination button:disabled { opacity: .45; cursor: not-allowed; }
.dz-orders-v2-retry { margin-top: 18px; border: 0; cursor: pointer; }
.dz-orders-v2-update-status { margin: 12px 0 0; color: #afcbd5; font-size: 13px; }
.dz-orders-v2-details-trigger:focus-visible,
.dz-orders-v2-pagination button:focus-visible,
.dz-orders-v2-retry:focus-visible { outline: 3px solid #72e6e4; outline-offset: 3px; }
@media(max-width: 500px) {
  .dz-orders-v2-line { flex-wrap: wrap; }
  .dz-orders-v2-line > div { flex: 1 1 100%; }
  .dz-orders-v2-line > span { flex: 0 1 auto; margin-inline-start: auto; }
  .dz-orders-v2-total-line > span:last-child { min-width: 0; max-width: 65%; }
  .dz-orders-v2-order-head, .dz-orders-v2-order-bottom { align-items: flex-start; }
}
</style>
