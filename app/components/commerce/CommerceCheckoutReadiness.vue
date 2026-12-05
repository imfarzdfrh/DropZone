<script setup lang="ts">
interface ReviewItem {
  variant_id: string
  product_id: string
  slug: string
  sku: string
  title: string
  quantity: number
  available_units: number
  approval_status: string
  unit_price_toman: string
  reasons: string[]
  ready_for_payment_review: boolean
}
interface Readiness {
  data: {
    items: ReviewItem[]
    customer_email_verified: boolean
    items_verified: boolean
    requires_delivery: boolean
    shipping_quote_ready: boolean
    payment_gateway_ready: boolean
    order_creation_enabled: boolean
    blockers: string[]
  }
  advisory_only: true
}

const api = useCommerceApi()
const cart = useCommerceCart()
const account = useAccount()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const l = (en: string, persian: string) => fa.value ? persian : en
const pending = ref(false)
const review = ref<Readiness | null>(null)
const failure = ref('')
let requestId = 0

// Track only identity and server-cart changes; never trust client prices for payment.
const revisionKey = computed(() => JSON.stringify({
  customer: account.user.value?.id || null,
  ready: account.initialized.value && !account.loading.value &&
    cart.initialized.value && !cart.busy.value,
  cart: cart.cart.value?.data.items.map(item => [
    item.variant_id, item.quantity, item.unit_price_toman, item.available_units,
  ]) || [],
}))
const authenticated = computed(() => account.isReal && !!account.user.value)

async function runReview() {
  const nextId = ++requestId
  review.value = null
  failure.value = ''
  pending.value = false
  if (!authenticated.value || !account.initialized.value ||
      account.loading.value || !cart.initialized.value || cart.busy.value) return
  pending.value = true
  try {
    const result = await api.fetch<Readiness>(api.endpoint('/api/v1/checkout/readiness'))
    if (nextId === requestId) review.value = result
  } catch {
    if (nextId === requestId) {
      failure.value = 'بررسی وضعیت سفارش در سرور در دسترس نیست؛ بدون دریافت نتیجه معتبر ادامه نده.'
    }
  } finally {
    if (nextId === requestId) pending.value = false
  }
}
watch(revisionKey, () => { void runReview() }, { immediate: true })
onBeforeUnmount(() => { requestId++ })

function reasonLabel(reason: string) {
  const labels: Record<string, [string, string]> = {
    product_inactive: ['Inactive product or variant', 'محصول یا مدل غیرفعال است'],
    stock_unavailable: ['Stock is insufficient', 'موجودی آزاد کافی نیست'],
    price_unavailable: ['Confirmed price is missing', 'قیمت معتبر ثبت نشده'],
    missing_product_photo: ['Product photo is missing', 'تصویر اصلی محصول ناقص است'],
    missing_specifications: ['Specifications are incomplete', 'مشخصات فنی ناقص‌اند'],
    approval_missing: ['Seller has not approved this product', 'تأیید رسمی فروشنده ثبت نشده'],
    approval_stale: ['Approval expired after product changes', 'تأیید قبلی پس از تغییر اطلاعات نامعتبر شده'],
    approval_revoked: ['Seller approval was revoked', 'تأیید فروشنده لغو شده'],
  }
  return (labels[reason] || ['Additional review required', 'نیازمند بررسی بیشتر'])[fa.value ? 1 : 0]
}
</script>

<template>
  <section class="dz-preflight" :dir="fa ? 'rtl' : 'ltr'" aria-label="بررسی آمادگی سفارش">
    <div class="dz-preflight-head">
      <div>
        <span class="dz-preflight-kicker">{{ l('LIVE ORDER READINESS', 'آمادگی ثبت سفارش واقعی') }}</span>
        <h3>{{ l('What is still needed before checkout?', 'برای فعال شدن خرید چه مواردی مانده؟') }}</h3>
        <p>{{ l(
          'This independent server check does not create an order, reserve stock or accept payment.',
          'این بررسی مستقل سرور هیچ سفارشی ثبت نمی‌کند، موجودی رزرو نمی‌کند و پولی دریافت نمی‌کند.'
        ) }}</p>
      </div>
      <Button
        type="button" class="dz-preflight-refresh" :disabled="pending || !authenticated"
        @click="runReview" variant="outline" size="sm">
        {{ pending ? l('Checking…', 'در حال بررسی…') : l('Check again', 'بررسی مجدد') }}
      </Button>
    </div>

    <p v-if="!authenticated" class="dz-preflight-warn" role="status">
      {{ l('Sign in to view your personal checkout readiness.', 'برای بررسی آمادگی سبد خودت وارد حساب کاربری شو.') }}
      <NuxtLink to="/login?redirect=%2Fcheckout">{{ l('Sign in', 'ورود') }}</NuxtLink>
    </p>
    <p v-else-if="pending" class="dz-preflight-status" role="status">
      {{ l('Checking prices, stock and supplier approvals from PostgreSQL…', 'در حال بررسی قیمت، موجودی و تأیید فروشنده از دیتابیس…') }}
    </p>
    <p v-else-if="failure" class="dz-preflight-warn" role="alert">
      {{ l('The review could not complete. Checkout stays disabled.', 'بررسی انجام نشد و ثبت سفارش همچنان غیرفعال است.') }}
    </p>
    <template v-else-if="review">
      <p class="dz-preflight-warn" role="status">
        {{ review.data.items_verified
          ? l('Items and account passed preliminary checks. Shipping and payment are still unavailable.', 'کالاها و حساب از بررسی اولیه عبور کرده‌اند، اما محاسبه ارسال و پرداخت هنوز آماده نیستند.')
          : l('Some items or account details require verification before a real order.', 'برخی کالاها یا اطلاعات حساب قبل از سفارش واقعی باید تأیید شوند.') }}
      </p>
      <div class="dz-preflight-checks">
        <span :class="{ ok: review.data.customer_email_verified }">
          {{ review.data.customer_email_verified ? '✓' : '!' }}
          {{ l('Verified email', 'ایمیل تأییدشده') }}
        </span>
        <span :class="{ ok: review.data.items_verified }">
          {{ review.data.items_verified ? '✓' : '!' }}
          {{ l('Seller-approved items and stock', 'تأیید فروشنده و موجودی') }}
        </span>
        <span :class="{ ok: !review.data.requires_delivery || review.data.shipping_quote_ready }">
          {{ !review.data.requires_delivery || review.data.shipping_quote_ready ? '✓' : '!' }}
          {{ l('Shipping quote', 'هزینه ارسال') }}
        </span>
        <span :class="{ ok: review.data.payment_gateway_ready }">
          {{ review.data.payment_gateway_ready ? '✓' : '!' }}
          {{ l('Secure payment gateway', 'درگاه پرداخت امن') }}
        </span>
      </div>
      <p v-if="!review.data.customer_email_verified" class="dz-preflight-note">
        {{ l('Verify your email in account settings.', 'برای تأیید ایمیل به تنظیمات حساب برو.') }}
        <NuxtLink to="/account/settings">{{ l('Account settings', 'تنظیمات حساب') }}</NuxtLink>
      </p>
      <div v-if="review.data.items.some(item => item.reasons.length)" class="dz-preflight-items">
        <div
          v-for="item in review.data.items.filter(entry => entry.reasons.length)"
          :key="item.variant_id" class="dz-preflight-item">
          <NuxtLink :to="'/products/' + item.slug"><strong>{{ item.title }}</strong></NuxtLink>
          <ul>
            <li v-for="reason in item.reasons" :key="reason">{{ reasonLabel(reason) }}</li>
          </ul>
        </div>
      </div>
      <p class="dz-preflight-note">
        {{ l(
          'Readiness is a moment-in-time estimate, not a payment quote or stock hold. The final order must verify all conditions again.',
          'نتیجه فقط وضعیت فعلی را نشان می‌دهد؛ نه قیمت نهایی پرداخت و نه رزرو موجودی. هنگام ثبت سفارش واقعی همه شرایط باید دوباره کنترل شوند.'
        ) }}
      </p>
    </template>
  </section>
</template>

<style scoped>
.dz-preflight{display:grid;gap:16px;padding:20px;border:1px solid var(--dz-panel-border);border-radius:17px;background:var(--dz-panel-background);color:var(--color-foreground);
  box-shadow: var(--dz-panel-shadow);
}
.dz-preflight-head{display:flex;align-items:start;justify-content:space-between;flex-wrap:wrap;gap:14px}
.dz-preflight-head>div{flex:1 1 340px}
.dz-preflight-kicker{font-size:11px;font-weight:800;letter-spacing:.08em;color:var(--color-info-tint-50)}
.dz-preflight-head h3{margin:8px 0;font-size:19px;font-weight:800}
.dz-preflight-head p,.dz-preflight-note{margin:0;color:var(--color-muted);font-size:12px;line-height:1.8}
.dz-preflight-warn,.dz-preflight-status{margin:0;padding:12px 14px;border-radius:11px;background:color-mix(in srgb, var(--color-primary-shade-75) 10.98%, transparent);border:1px solid color-mix(in srgb, var(--color-primary-tint-25) 36.08%, transparent);color:var(--color-primary-tint-75);font-size:12px;line-height:1.85}
.dz-preflight-checks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.dz-preflight-checks span{border:1px solid var(--color-primary-shade-60);border-radius:11px;background:color-mix(in srgb, var(--color-primary-shade-45) 9.41%, transparent);padding:10px;color:var(--color-primary-tint-50);font-size:12px;line-height:1.7}
.dz-preflight-checks span.ok{color:var(--color-success-tint-75);border-color:var(--color-info-shade-60);background:color-mix(in srgb, var(--color-info-shade-60) 13.33%, transparent)}
.dz-preflight-items{display:grid;gap:9px}
.dz-preflight-item{padding:12px 14px;border-radius:11px;background:var(--dz-panel-background);border:1px solid var(--dz-panel-border);
  box-shadow: var(--dz-panel-shadow);
}
.dz-preflight-item strong{font-size:13px;line-height:1.5;color:var(--color-white)}
.dz-preflight-item ul{padding-inline-start:20px;color:var(--color-primary-tint-50);font-size:12px;line-height:1.9;margin:7px 0 0}
.dz-preflight a{color:var(--color-info-tint-75);text-decoration:underline;text-underline-offset:3px}
.dz-preflight-note{padding:0 2px}
@media(max-width:540px){.dz-preflight-checks{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.dz-preflight *{transition:none}}
</style>
