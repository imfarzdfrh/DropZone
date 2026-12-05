<script setup lang="ts">
import { formatToman } from '~/utils/commerce'

interface Line {
  variant_id: string
  sku: string
  slug: string
  title_fa: string
  title_en: string | null
  variant_title: string
  kind: string
  quantity: number
  available_units: number
  unit_price_toman: string
  line_total_toman: string
  reasons: string[]
}
interface Proforma {
  lines: Line[]
  subtotal_toman: string
  requires_delivery: boolean
  customer_email_verified: boolean
  shipping: null | {
    carrier_name: string
    service_name: string
    province: string
    city: string
    fee_toman: string
    expires_at: string
  }
  indicative_total_toman: string | null
  review_ready: boolean
  blockers: string[]
  taxes_calculated: false
  order_creation_enabled: false
  payment_enabled: false
}
const api = useCommerceApi()
const account = useAccount()
const cart = useCommerceCart()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const L = (en: string, persian: string) => fa.value ? persian : en
const money = (value: string) => formatToman(value, fa.value ? 'fa' : 'en')
const signedIn = computed(() => account.isReal && !!account.user.value)
const busy = ref(false)
const error = ref('')
const result = ref<Proforma | null>(null)
let generation = 0

const revision = computed(() => JSON.stringify({
  user: account.user.value?.id || null,
  initialized: cart.initialized.value,
  busy: cart.busy.value,
  items: cart.cart.value?.data.items.map(item => [
    item.variant_id, item.quantity, item.unit_price_toman, item.available_units,
  ]) || [],
}))
watch(revision, () => {
  generation++
  result.value = null
  busy.value = false
  if (import.meta.client && signedIn.value && cart.initialized.value && !cart.busy.value)
    void refresh()
})
onMounted(() => {
  if (signedIn.value && cart.initialized.value && !cart.busy.value) void refresh()
})
onBeforeUnmount(() => { generation++ })

async function refresh() {
  if (!signedIn.value || !cart.initialized.value || cart.busy.value) return
  const id = ++generation
  error.value = ''
  busy.value = true
  try {
    const response = await api.fetch<{ data: Proforma }>(
      api.endpoint('/api/v1/checkout/proforma'))
    if (id === generation) result.value = response.data
  } catch {
    if (id === generation) {
      result.value = null
      error.value = L(
        'Could not verify the order estimate. No total can be trusted.',
        'امکان تأیید پیش‌فاکتور نبود؛ فعلاً هیچ مبلغی قطعی نیست.',
      )
    }
  } finally {
    if (id === generation) busy.value = false
  }
}
const labels: Record<string, [string, string]> = {
  email_not_verified: ['Verify your email', 'ایمیل حساب باید تأیید شود'],
  cart_empty: ['Your cart is empty', 'سبد خرید خالی است'],
  cart_too_large: ['Too many cart lines', 'تعداد اقلام سبد بیش از حد است'],
  cart_items_need_review: ['Items require seller approval or stock review', 'تأیید کالا یا بررسی موجودی لازم است'],
  subtotal_exceeds_limit: ['Subtotal exceeds permitted limit', 'جمع کالاها از سقف مجاز بیشتر است'],
  shipping_service_disabled: ['Shipping estimate service is disabled', 'استعلام ارسال هنوز فعال نشده'],
  shipping_quote_missing_stale_or_expired: [
    'Current confirmed shipping quote is missing or expired',
    'استعلام تأییدشده ارسال موجود نیست یا اعتبارش تمام شده',
  ],
  shipping_quote_needs_recheck: ['Review your cart before shipping', 'قبل از استعلام ارسال، سبد را اصلاح کن'],
}
function reason(value: string) {
  const label = labels[value] || ['Further review required', 'بررسی بیشتر لازم است']
  return label[fa.value ? 1 : 0]
}
</script>

<template>
  <section class="dz-proforma" :dir="fa ? 'rtl' : 'ltr'">
    <div class="dz-proforma-head">
      <div>
        <span class="dz-proforma-kicker">{{ L('ORDER ESTIMATE', 'پیش‌فاکتور آزمایشی') }}</span>
        <h3>{{ L('Review all estimated costs', 'بازبینی جمع هزینه‌های سفارش') }}</h3>
        <p>{{ L(
          'Fresh server-side prices only. This is not a tax invoice, a purchase confirmation or a payment request.',
          'قیمت‌ها از سرور بررسی می‌شوند؛ این سند فاکتور مالیاتی، تأیید خرید یا درخواست پرداخت نیست.',
        ) }}</p>
      </div>
      <button
        class="dz-proforma-refresh" type="button" :disabled="busy || !signedIn"
        @click="refresh">{{ busy ? L('Checking…', 'در حال بررسی…') : L('Refresh estimate', 'به‌روزرسانی پیش‌فاکتور') }}</button>
    </div>
    <p v-if="!signedIn" class="dz-proforma-note">
      {{ L('Sign in for a private order estimate.', 'برای دیدن پیش‌فاکتور اختصاصی وارد حساب شو.') }}
    </p>
    <p v-else-if="busy" class="dz-proforma-note" role="status">
      {{ L('Checking latest product, stock and shipping state…', 'در حال بررسی جدیدترین وضعیت کالا، موجودی و ارسال…') }}
    </p>
    <p v-else-if="error" class="dz-proforma-error" role="alert">{{ error }}</p>
    <template v-else-if="result">
      <div class="dz-proforma-lines">
        <div v-for="line in result.lines" :key="line.variant_id" class="dz-proforma-line">
          <div>
            <NuxtLink :to="'/products/'+line.slug">
              <strong>{{ fa ? line.title_fa : (line.title_en || line.title_fa) }}</strong>
            </NuxtLink>
            <small>{{ line.variant_title }} · {{ L('Qty', 'تعداد') }}: {{ line.quantity }}</small>
            <small v-if="line.reasons.length" class="dz-proforma-error">
              {{ L('Item needs review', 'این کالا نیاز به بررسی دارد') }}
            </small>
          </div>
          <b dir="ltr">{{ money(line.line_total_toman) }} {{ L('toman', 'تومان') }}</b>
        </div>
      </div>
      <div class="dz-proforma-totals">
        <div><span>{{ L('Products subtotal', 'جمع محصولات') }}</span>
          <strong dir="ltr">{{ money(result.subtotal_toman) }} {{ L('toman', 'تومان') }}</strong></div>
        <div v-if="result.requires_delivery">
          <span>{{ L('Shipping estimate', 'هزینه ارسال استعلامی') }}</span>
          <strong v-if="result.shipping" dir="ltr">{{ money(result.shipping.fee_toman) }} {{ L('toman', 'تومان') }}</strong>
          <strong v-else>{{ L('Not yet verified', 'هنوز تأیید نشده') }}</strong>
        </div>
        <p v-if="result.shipping" class="dz-proforma-detail">
          {{ result.shipping.carrier_name }} — {{ result.shipping.service_name }}
          · {{ result.shipping.province }} / {{ result.shipping.city }}
          · {{ L('Expires', 'اعتبار تا') }}:
          {{ new Date(result.shipping.expires_at).toLocaleString(fa ? 'fa-IR' : 'en-US') }}
        </p>
        <div class="dz-proforma-grand">
          <span>{{ L('Indicative total, excluding uncalculated taxes', 'جمع برآوردی بدون مالیات محاسبه‌نشده') }}</span>
          <strong v-if="result.indicative_total_toman" dir="ltr">
            {{ money(result.indicative_total_toman) }} {{ L('toman', 'تومان') }}
          </strong>
          <strong v-else>{{ L('Cannot calculate safely', 'قابل محاسبه معتبر نیست') }}</strong>
        </div>
      </div>
      <div v-if="result.blockers.length" class="dz-proforma-blockers" role="status">
        <strong>{{ L('Before a final invoice can be created:', 'برای صدور فاکتور نهایی باید این موارد برطرف بشن:') }}</strong>
        <ul><li v-for="blocker in result.blockers" :key="blocker">{{ reason(blocker) }}</li></ul>
      </div>
      <p v-else class="dz-proforma-success">
        {{ L(
          'The preliminary item and delivery checks passed. Final fulfillment, taxes and payment still require separate approval.',
          'کنترل اولیه کالا و ارسال موفق بود؛ مالیات، تحویل قطعی و پرداخت هنوز به بررسی جداگانه نیاز دارن.',
        ) }}
      </p>
      <p class="dz-proforma-disclaimer">
        {{ L(
          'No inventory is held. Taxes and delivery date are not confirmed. This estimate may change at any time; real ordering and payment are disabled.',
          'موجودی رزرو نشده، مالیات و زمان تحویل تأیید نشده و قیمت‌ها ممکنه تغییر کنن. ثبت سفارش و پرداخت واقعی همچنان غیرفعاله.',
        ) }}
      </p>
      <button type="button" class="dz-proforma-locked" disabled>
        {{ L('Order and payment unavailable', 'ثبت سفارش و پرداخت غیرفعال') }}
      </button>
    </template>
  </section>
</template>

<style scoped>
.dz-proforma{display:grid;gap:17px;padding:clamp(18px,2.7vw,28px);border-radius:18px;border:1px solid #477a87;background:linear-gradient(130deg,#132d39,#101f30);color:#e8f6f8}
.dz-proforma-head{display:flex;align-items:start;justify-content:space-between;flex-wrap:wrap;gap:16px}
.dz-proforma-head>div{flex:1 1 300px}
.dz-proforma-head h3{font-size:21px;font-weight:800;margin:7px 0 12px}
.dz-proforma-head p,.dz-proforma-disclaimer{color:#a9c4cf;font-size:12px;line-height:1.9;margin:0}
.dz-proforma-kicker{font-size:11px;font-weight:800;letter-spacing:.08em;color:#91e6d5}
.dz-proforma-refresh{border:1px solid #75b8ad;border-radius:10px;background:transparent;color:#c1f4e8;padding:11px 14px;font-size:12px;font-weight:750;cursor:pointer}
.dz-proforma-refresh:disabled{opacity:.5;cursor:default}
.dz-proforma-lines{display:grid;gap:0}
.dz-proforma-line{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 0;border-bottom:1px solid #365363}
.dz-proforma-line>div{display:grid;gap:6px}
.dz-proforma-line a{color:#e7f9f6}
.dz-proforma-line small{font-size:12px;color:#a5c0ca}
.dz-proforma-line b{font-size:13px;white-space:nowrap}
.dz-proforma-totals{display:grid;gap:14px}
.dz-proforma-totals>div:not(.dz-proforma-detail){display:flex;justify-content:space-between;align-items:center;gap:14px;font-size:13px}
.dz-proforma-totals strong{color:#eafbf4}
.dz-proforma-grand{border-top:1px solid #497380;padding-top:16px;font-size:15px!important}
.dz-proforma-grand strong{color:#9feedd}
.dz-proforma-detail{font-size:12px;color:#a6d7d2;margin:0}
.dz-proforma-blockers{border:1px solid #a28152;background:#ad75221e;padding:15px;border-radius:12px;color:#f6d6a6;font-size:12px;line-height:1.8}
.dz-proforma-blockers ul{margin:8px 0 0;padding-inline-start:18px}
.dz-proforma-note,.dz-proforma-success{color:#a3e5cb;font-size:12px;line-height:1.8;margin:0}
.dz-proforma-error{color:#ffb2a5!important;font-size:12px}
.dz-proforma-locked{border:0;border-radius:11px;padding:13px;background:#536773;color:#d6e2e7;font-weight:800;cursor:not-allowed;opacity:.72}
@media(max-width:590px){.dz-proforma-line{flex-wrap:wrap}.dz-proforma-line b{margin-inline-start:auto}.dz-proforma-totals>div{flex-wrap:wrap}}
</style>
