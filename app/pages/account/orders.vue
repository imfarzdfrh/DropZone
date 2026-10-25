<script setup lang="ts">
const { locale } = useLocale();
const fa = computed(() => locale.value === 'fa');
const L = (en: string, persian: string) => fa.value ? persian : en;
type DemoStatus = 'processing' | 'completed';
interface DemoOrder {
  id: string;
  status: DemoStatus;
  date: string;
  lines: Array<{ name: string; quantity: number; price: number }>;
}
const exampleOrders: DemoOrder[] = [
  { id: 'SAMPLE-1024', status: 'processing', date: '2026-10-20', lines: [{ name: 'Pulse Wireless Headset', quantity: 1, price: 89 }, { name: 'Strike 75 Mechanical Keyboard', quantity: 1, price: 119 }] },
  { id: 'SAMPLE-1023', status: 'completed', date: '2026-10-12', lines: [{ name: 'Horizon 27 Gaming Monitor', quantity: 1, price: 279 }] },
];
const showSamples = ref(false);
const filter = ref<'all' | DemoStatus>('all');
const expanded = ref<string | null>(null);
const orders = computed(() => showSamples.value
  ? exampleOrders.filter((order) => filter.value === 'all' || order.status === filter.value)
  : []);
const total = (order: DemoOrder) => order.lines.reduce((sum, item) => sum + item.price * item.quantity, 0);
useSeoMeta({
  title: () => L('Orders | DropZone', 'سفارش‌ها | دراپ‌زون'),
  description: () => L('Order history preview.', 'پیش‌نمایش تاریخچه سفارش‌ها.'),
});
</script>

<template>
  <AccountShell>
    <div class="dz-orders">
      <div class="dz-orders-top">
        <div>
          <span class="dz-orders-kicker">{{ L('YOUR PURCHASES', 'خریدهای شما') }}</span>
          <h2>{{ L('Order history', 'تاریخچه سفارش‌ها') }}</h2>
          <p>{{ L('Your real orders will appear here when the order service is connected.', 'سفارش‌های واقعی بعد از اتصال سرویس سفارش در این بخش نمایش داده می‌شن.') }}</p>
        </div>
        <span class="dz-orders-count">{{ L('0 REAL ORDERS', '۰ سفارش واقعی') }}</span>
      </div>
      <div class="dz-orders-tools">
        <div class="dz-orders-filters" role="group" :aria-label="L('Filter order previews', 'فیلتر پیش‌نمایش‌ها')">
          <button v-for="option in [
            { id: 'all', en: 'All', fa: 'همه' },
            { id: 'processing', en: 'In progress', fa: 'در جریان' },
            { id: 'completed', en: 'Completed', fa: 'تکمیل‌شده' },
          ]" :key="option.id" type="button" :aria-pressed="filter === option.id" :class="{ active: filter === option.id }" @click="filter = option.id as 'all' | DemoStatus">
            {{ L(option.en, option.fa) }}
          </button>
        </div>
        <button class="dz-orders-example-toggle" type="button" :aria-pressed="showSamples" @click="showSamples = !showSamples; expanded = null">
          {{ showSamples ? L('Hide examples', 'پنهان‌کردن نمونه‌ها') : L('Preview sample orders', 'نمایش سفارش‌های نمونه') }}
        </button>
      </div>
      <p v-if="showSamples" class="dz-orders-warning" role="status">{{ L('DESIGN PREVIEW — These are fictional examples, not purchases made by your account.', 'پیش‌نمایش طراحی — این سفارش‌ها ساختگی هستن و هیچ خرید واقعی روی حسابت انجام نشده.') }}</p>
      <section v-if="!showSamples" class="dz-orders-empty">
        <span aria-hidden="true">▤</span>
        <h3>{{ L('No real orders yet', 'هنوز سفارش واقعی ثبت نشده') }}</h3>
        <p>{{ L('Browse the store or preview how order tracking cards will look after backend integration.', 'می‌تونی محصولات رو ببینی یا چیدمان کارت‌های پیگیری سفارش رو آزمایش کنی.') }}</p>
        <NuxtLink to="/shop">{{ L('Explore the shop', 'مشاهده فروشگاه') }}</NuxtLink>
      </section>
      <section v-else class="dz-orders-list" :aria-label="L('Sample orders', 'سفارش‌های نمونه')">
        <article v-for="order in orders" :key="order.id" class="dz-orders-item">
          <header>
            <div><small>{{ L('SAMPLE ORDER', 'سفارش نمونه') }}</small><h3>{{ order.id }}</h3><span>{{ order.date }}</span></div>
            <span class="dz-orders-status" :class="order.status">{{ order.status === 'completed' ? L('Completed', 'تکمیل‌شده') : L('In progress', 'در جریان') }}</span>
          </header>
          <div class="dz-orders-meta">
            <span>{{ L('Items', 'تعداد کالا') }}: <strong>{{ order.lines.reduce((sum, item) => sum + item.quantity, 0) }}</strong></span>
            <span>{{ L('Sample total', 'جمع نمونه') }}: <strong dir="ltr">${{ total(order).toFixed(2) }}</strong></span>
          </div>
          <button class="dz-orders-details" type="button" :aria-expanded="expanded === order.id" @click="expanded = expanded === order.id ? null : order.id">
            {{ expanded === order.id ? L('Hide details', 'بستن جزئیات') : L('View example details', 'جزئیات نمونه') }}
          </button>
          <div v-if="expanded === order.id" class="dz-orders-lines">
            <div v-for="line in order.lines" :key="line.name"><span>{{ line.name }} × {{ line.quantity }}</span><strong dir="ltr">${{ (line.price * line.quantity).toFixed(2) }}</strong></div>
            <p>{{ L('Tracking, payment receipts, refunds and fulfillment events will require live order APIs.', 'پیگیری مرسوله، رسید پرداخت، بازپرداخت و وضعیت ارسال بعداً به API سفارش متصل می‌شن.') }}</p>
          </div>
        </article>
        <div v-if="!orders.length" class="dz-orders-empty"><p>{{ L('No sample orders in this filter.', 'برای این فیلتر سفارش نمونه‌ای وجود نداره.') }}</p></div>
      </section>
    </div>
  </AccountShell>
</template>

<style scoped>
.dz-orders { display:grid; gap:22px; }
.dz-orders-top { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:15px; }
.dz-orders-kicker { color:#f4a65d; font-weight:850; font-size:12px; letter-spacing:.08em; }
.dz-orders-top h2 { font-size:clamp(24px,3vw,34px); font-weight:850; margin:12px 0; }
.dz-orders-top p,.dz-orders-empty p { color:#aab9c8; line-height:1.85; }
.dz-orders-count { font-size:11px; font-weight:850; letter-spacing:.05em; color:#c3d2e3; border:1px solid #506072; padding:10px 14px; border-radius:8px; }
.dz-orders-tools { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:14px; }
.dz-orders-filters { display:flex; flex-wrap:wrap; gap:8px; }
.dz-orders-filters button,.dz-orders-example-toggle,.dz-orders-details { border:1px solid #40536b; background:#192633; color:#d9e3f0; padding:9px 14px; border-radius:9px; cursor:pointer; font-weight:750; font-size:13px; }
.dz-orders-filters button.active { border-color:#f3a05a; color:#ffd3a7; background:#f5913e20; }
.dz-orders-example-toggle { color:#ffbb85; }
.dz-orders-warning { padding:13px 15px; background:#30271b; border:1px solid #aa7741; border-radius:9px; font-size:13px; line-height:1.7; color:#ffe0b8; }
.dz-orders-empty,.dz-orders-item { border:1px solid #34475b; border-radius:15px; background:linear-gradient(120deg,#192532,#111d2a); padding:clamp(20px,3vw,32px); }
.dz-orders-empty { text-align:center; padding-block:65px; }
.dz-orders-empty>span { display:inline-grid; place-items:center; width:66px; height:66px; font-size:37px; border-radius:17px; background:#f3944020; color:#ffba7a; }
.dz-orders-empty h3 { font-size:21px; margin:18px 0 9px; }
.dz-orders-empty a { display:inline-block; margin-top:16px; background:#f1a162; color:#14181e; border-radius:9px; font-weight:800; padding:11px 17px; }
.dz-orders-list { display:grid; gap:15px; }
.dz-orders-item header { display:flex; gap:10px; justify-content:space-between; align-items:start; }
.dz-orders-item header small { color:#f3b077; font-size:10px; font-weight:850; letter-spacing:.05em; }
.dz-orders-item h3 { margin:7px 0; font-size:21px; }
.dz-orders-item header span:not(.dz-orders-status) { color:#9fb2c7; }
.dz-orders-status { border:1px solid #a16f40; color:#ffd4a7; background:#a16f401c; border-radius:100px; padding:8px 11px; font-size:11px; white-space:nowrap; }
.dz-orders-status.completed { border-color:#477f6b; color:#b7edd4; background:#477f6b25; }
.dz-orders-meta { display:flex; flex-wrap:wrap; gap:18px; padding:20px 0; color:#acbdd0; }
.dz-orders-meta strong { color:#fff; }
.dz-orders-lines { padding-top:18px; display:grid; gap:12px; }
.dz-orders-lines>div { display:flex; justify-content:space-between; gap:16px; border-bottom:1px solid #38495b; padding-bottom:10px; }
.dz-orders-lines p { color:#acb9c8; font-size:12px; line-height:1.7; }
</style>
