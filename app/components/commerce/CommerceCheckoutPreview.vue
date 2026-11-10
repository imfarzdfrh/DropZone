<script setup lang="ts">
import { formatToman } from '~/utils/commerce'
import type { CommerceCartLine } from '~/types/commerce'

const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const L = (en: string, persian: string) => fa.value ? persian : en
const cart = useCommerceCart()
const api = useCommerceApi()
const shippingQuotesEnabled = String(useRuntimeConfig().public.shippingQuotesEnabled) === 'true'
const data = computed(() => cart.cart.value?.data ?? null)
const items = computed(() => data.value?.items ?? [])
const money = (amount: string) => formatToman(amount, fa.value ? 'fa' : 'en')
const title = (line: CommerceCartLine) => fa.value ? line.title_fa : (line.title_en || line.title_fa)
const hasStockProblems = computed(() => items.value.some((item) => !item.is_available))
const count = computed(() => data.value?.count ?? 0)
const savings = computed(() => items.value.reduce((total, item) => {
  const list = BigInt(item.regular_price_toman)
  const sold = BigInt(item.unit_price_toman)
  return total + (list > sold ? (list - sold) * BigInt(item.quantity) : 0n)
}, BigInt(0)).toString())

// The initial cart snapshot can be stale after navigating from /cart. Every
// checkout visit revalidates it. Never render cached prices as a fresh quote.
const refreshedOnEntry = ref(false)
const checkingLatest = ref(true)
let firstCheckStarted = false

async function checkLatestCart() {
  if (cart.busy.value) return
  checkingLatest.value = true
  refreshedOnEntry.value = false
  try {
    await cart.refresh()
    refreshedOnEntry.value = !!cart.cart.value && !cart.error.value
  } finally {
    checkingLatest.value = false
  }
}

onMounted(() => {
  // The shared cart composable may already be fetching on mount. Recheck only
  // after it settles so a busy shortcut never counts as verification.
  watch(cart.busy, (busy) => {
    if (!busy && !firstCheckStarted) {
      firstCheckStarted = true
      void checkLatestCart()
    }
  }, { immediate: true })
})

// Read-only: no contact, delivery, order, or payment submission.
</script>

<template>
  <section class="dz-live-preview" :dir="fa ? 'rtl' : 'ltr'" aria-labelledby="dz-live-preview-heading">
    <div class="dz-live-preview-intro">
      <span class="dz-live-preview-overline">
        <StoreIcon name="shield" :size="18" />
        {{ L('PRE-CHECKOUT / REVIEW ONLY', 'پیش‌نمایش سفارش / فقط بازبینی') }}
      </span>
      <h2 id="dz-live-preview-heading">{{ L('Review your live cart', 'سبد خرید واقعی خودت را بررسی کن') }}</h2>
      <p>{{ L(
        'Prices and availability come directly from the shop. No order is placed, no inventory is reserved, and no payment is taken on this page.',
        'قیمت و موجودی از فروشگاه دریافت می‌شوند. در این صفحه سفارشی ثبت نمی‌شود، کالایی رزرو نمی‌شود و هیچ پرداختی انجام نمی‌گیرد.'
      ) }}</p>
    </div>

    <CommerceCheckoutReadiness />
    <CommerceShippingQuote v-if="shippingQuotesEnabled" />
    <CommerceCheckoutProforma />

    <div v-if="checkingLatest" class="dz-live-preview-notice" role="status" aria-live="polite">
      <StoreIcon name="cart" :size="24" />
      <div>
        <strong>{{ L('Verifying the latest cart…', 'در حال تأیید آخرین وضعیت سبد…') }}</strong>
        <p>{{ L('Updated prices and availability are being checked with the store.', 'قیمت و موجودی به‌روز محصولات از فروشگاه بررسی می‌شوند.') }}</p>
      </div>
    </div>

    <div
      v-else-if="cart.error.value || !refreshedOnEntry"
      class="dz-live-preview-notice" role="alert">
      <StoreIcon name="shield" :size="24" />
      <div>
        <strong>{{ L('Your latest cart could not be verified', 'آخرین وضعیت سبد خرید تأیید نشد') }}</strong>
        <p>{{ L('Do not rely on previous prices or availability. Please reload the cart.', 'به قیمت یا موجودی قبلی اعتماد نکن؛ سبد خرید را دوباره دریافت کن.') }}</p>
        <button
          type="button" :disabled="cart.busy.value" class="dz-live-preview-link"
          @click="checkLatestCart">
          {{ L('Try again', 'تلاش دوباره') }}
        </button>
      </div>
    </div>

    <div v-else-if="!items.length" class="dz-live-preview-notice">
      <StoreIcon name="cart" :size="28" />
      <div>
        <strong>{{ L('Your cart is empty', 'سبد خریدت خالی است') }}</strong>
        <p>{{ L('Choose products before reviewing your order.', 'برای بازبینی سفارش، ابتدا محصولی انتخاب کن.') }}</p>
        <NuxtLink class="dz-live-preview-link" to="/shop">{{ L('Browse products', 'مشاهده فروشگاه') }}</NuxtLink>
      </div>
    </div>

    <div v-else class="dz-live-preview-layout">
      <section class="dz-live-preview-panel" :aria-label="L('Cart item review', 'بازبینی اقلام سبد')">
        <header class="dz-live-preview-panel-head">
          <h3>{{ L('Selected items', 'محصولات انتخابی') }}</h3>
          <span>{{ count.toLocaleString(fa ? 'fa-IR' : 'en-US') }} {{ L('items', 'عدد') }}</span>
        </header>
        <article v-for="line in items" :key="line.variant_id" class="dz-live-preview-item">
          <NuxtLink :to="'/products/' + line.slug" class="dz-live-preview-thumb" :aria-label="title(line)">
            <img
              :src="api.mediaUrl(line.image_url) || '/images/catalog/setup.svg'"
              :alt="title(line)" width="76" height="76" loading="lazy">
          </NuxtLink>
          <div class="dz-live-preview-item-copy">
            <NuxtLink :to="'/products/' + line.slug"><strong>{{ title(line) }}</strong></NuxtLink>
            <span>{{ line.variant_title }} · {{ L('Quantity', 'تعداد') }} {{ line.quantity }}</span>
            <small :class="{ 'dz-live-preview-bad-stock': !line.is_available }">
              {{ line.is_available
                ? L('Stock currently available', 'موجودی فعلاً کافی است')
                : L('Stock or product unavailable — update your cart', 'موجودی کافی نیست یا محصول غیرفعال شده؛ سبد را اصلاح کن') }}
            </small>
          </div>
          <b class="dz-live-preview-line-price" dir="ltr">{{ money(line.line_total_toman) }}
            <span>{{ L('toman', 'تومان') }}</span>
          </b>
        </article>
        <div v-if="hasStockProblems" class="dz-live-preview-stock-warning" role="status">
          <StoreIcon name="shield" :size="20" />
          {{ L('One or more selections need attention. Fix their quantities in your cart.',
            'یک یا چند محصول نیاز به اصلاح دارند؛ تعدادشان را در سبد خرید بررسی کن.') }}
        </div>
        <NuxtLink to="/cart" class="dz-live-preview-secondary">
          <StoreIcon name="cart" :size="18" /> {{ L('Edit cart / quantities', 'ویرایش سبد و تعداد محصولات') }}
        </NuxtLink>
      </section>

      <aside class="dz-live-preview-panel dz-live-preview-totals" :aria-label="L('Price overview', 'خلاصه مبلغ')">
        <h3>{{ L('Price overview', 'خلاصه مبلغ') }}</h3>
        <div class="dz-live-preview-row">
          <span>{{ L('Items', 'تعداد محصولات') }}</span>
          <strong>{{ count.toLocaleString(fa ? 'fa-IR' : 'en-US') }}</strong>
        </div>
        <div v-if="savings !== '0'" class="dz-live-preview-row">
          <span>{{ L('Product discounts', 'تخفیف محصولات') }}</span>
          <strong dir="ltr">−{{ money(savings) }} {{ L('toman', 'تومان') }}</strong>
        </div>
        <div class="dz-live-preview-row dz-live-preview-sum">
          <span>{{ L('Current item subtotal', 'جمع فعلی محصولات') }}</span>
          <strong dir="ltr">{{ money(data?.subtotal_toman || '0') }} {{ L('toman', 'تومان') }}</strong>
        </div>
        <p class="dz-live-preview-fineprint">
          {{ L('Shipping, taxes, final payable total and delivery dates are not calculated yet.',
            'هزینه ارسال، مالیات، مبلغ نهایی قابل پرداخت و زمان تحویل هنوز محاسبه نشده‌اند.') }}
        </p>
        <div class="dz-live-preview-lock" role="note">
          <StoreIcon name="shield" :size="22" />
          <div>
            <strong>{{ L('Checkout and payment are locked', 'ثبت سفارش و پرداخت غیرفعال است') }}</strong>
            <p>{{ L('Review only. No card information is requested, and this is not a confirmed purchase.',
              'این مرحله فقط بازبینی است؛ اطلاعات کارت بانکی دریافت نمی‌شود و خرید تأییدشده‌ای نیست.') }}</p>
          </div>
        </div>
        <button type="button" class="dz-live-preview-disabled" disabled>
          <StoreIcon name="shield" :size="19" />
          {{ L('Payment unavailable', 'پرداخت فعلاً در دسترس نیست') }}
        </button>
        <NuxtLink class="dz-live-preview-continue" to="/shop">
          {{ L('Continue shopping', 'ادامه خرید') }}
        </NuxtLink>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.dz-live-preview { display: grid; gap: 22px; color: #e9f6f8; }
.dz-live-preview-intro { padding: clamp(18px, 3vw, 30px); border: 1px solid #37767a; border-radius: 18px; background: linear-gradient(120deg, #112b38, #102029); }
.dz-live-preview-overline { display: inline-flex; align-items: center; gap: 9px; color: #91f0df; font-size: 11px; font-weight: 800; letter-spacing: .05em; }
.dz-live-preview-intro h2 { font-size: clamp(22px, 3vw, 32px); font-weight: 850; margin: 13px 0; }
.dz-live-preview-intro p, .dz-live-preview-notice p { margin: 0; color: #b3cbd1; line-height: 1.85; font-size: 13px; }
.dz-live-preview-layout { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(270px, .85fr); align-items: start; gap: 18px; }
.dz-live-preview-panel { min-width: 0; border: 1px solid #31545d; border-radius: 18px; background: linear-gradient(135deg, #122734, #0e1d2a); padding: clamp(16px, 2.6vw, 28px); }
.dz-live-preview-panel h3 { margin: 0 0 20px; font-size: 19px; font-weight: 800; }
.dz-live-preview-panel-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.dz-live-preview-panel-head > span { font-size: 12px; color: #a5cad1; }
.dz-live-preview-item { display: flex; align-items: center; gap: 14px; border-top: 1px solid #2a4751; padding: 18px 0; }
.dz-live-preview-thumb { display: grid; place-items: center; width: 80px; height: 80px; flex: 0 0 80px; border-radius: 12px; background: #1d3944; }
.dz-live-preview-thumb img { width: 76px; height: 76px; object-fit: contain; }
.dz-live-preview-item-copy { flex: 1; min-width: 0; display: grid; gap: 7px; }
.dz-live-preview-item-copy strong { font-size: 14px; overflow-wrap: anywhere; }
.dz-live-preview-item-copy > span { font-size: 12px; color: #b3cad2; }
.dz-live-preview-item-copy small { font-size: 11px; color: #86dfc5; }
.dz-live-preview-item-copy .dz-live-preview-bad-stock { color: #ffc29a; }
.dz-live-preview-line-price { white-space: nowrap; font-size: 13px; }
.dz-live-preview-line-price span { font-size: 11px; font-weight: 400; }
.dz-live-preview-stock-warning { display: flex; gap: 9px; align-items: center; padding: 13px; background: #6b442d3a; border: 1px solid #a47953; border-radius: 12px; color: #ffd1a6; font-size: 12px; line-height: 1.8; }
.dz-live-preview-secondary, .dz-live-preview-link { display: inline-flex; justify-content: center; align-items: center; gap: 9px; min-height: 44px; border: 1px solid #478a8e; border-radius: 10px; padding: 9px 15px; color: #dcffff; font-weight: 750; font-size: 13px; }
.dz-live-preview-secondary { margin-top: 20px; }
.dz-live-preview-row { display: flex; justify-content: space-between; gap: 15px; align-items: baseline; font-size: 13px; padding: 11px 0; color: #b0cbd3; }
.dz-live-preview-row strong { font-size: 13px; color: #f2feff; }
.dz-live-preview-sum { border-top: 1px solid #385863; margin-top: 10px; padding-top: 21px; font-weight: 800; }
.dz-live-preview-sum strong { color: #8ef5e7; font-size: 16px; }
.dz-live-preview-fineprint { color: #a9c4d0; font-size: 12px; line-height: 1.8; }
.dz-live-preview-lock, .dz-live-preview-notice { display: flex; align-items: flex-start; gap: 13px; border: 1px solid #816342; border-radius: 13px; background: #6045232f; padding: 15px; margin: 18px 0; }
.dz-live-preview-lock > svg, .dz-live-preview-notice > svg { flex: 0 0 auto; color: #ffd29e; }
.dz-live-preview-lock strong, .dz-live-preview-notice strong { display: block; font-size: 13px; }
.dz-live-preview-lock p { margin: 7px 0 0; color: #e1c9aa; font-size: 12px; line-height: 1.75; }
.dz-live-preview-disabled { min-height: 48px; width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; border: 1px solid #56717d; border-radius: 11px; background: #263d48; color: #a8bec4; font-weight: 750; cursor: not-allowed; }
.dz-live-preview-continue { display: block; margin-top: 16px; text-align: center; font-size: 13px; color: #c1d6df; }
.dz-live-preview-link:focus-visible,
.dz-live-preview-secondary:focus-visible,
.dz-live-preview-continue:focus-visible,
.dz-live-preview-item a:focus-visible {
  outline: 3px solid #74f3e5;
  outline-offset: 3px;
}
.dz-live-preview-link:disabled { opacity: .6; cursor: not-allowed; }
.dz-live-preview-line-price { overflow-wrap: anywhere; }
@media(max-width: 370px) {
 .dz-live-preview-thumb { width: 65px; height: 65px; flex-basis: 65px; }
 .dz-live-preview-thumb img { max-width: 60px; max-height: 60px; }
 .dz-live-preview-item { gap: 10px; }
}
@media(max-width: 920px) { .dz-live-preview-layout { grid-template-columns: 1fr; } }
@media(max-width: 600px) {
 .dz-live-preview-item { flex-wrap: wrap; }
 .dz-live-preview-item-copy { flex: 1 1 calc(100% - 100px); }
 .dz-live-preview-line-price { width: 100%; text-align: end; }
 .dz-live-preview-panel { padding: 15px; }
 .dz-live-preview-sum { flex-wrap: wrap; }
}
@media(prefers-reduced-motion: reduce) { .dz-live-preview * { scroll-behavior: auto; transition: none; } }
</style>
