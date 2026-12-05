<script setup lang="ts">
import { formatToman } from '~/utils/commerce'
import type { CommerceCartLine } from '~/types/commerce'

import { normalizeDeliveryAddress, validDeliveryAddress, type DeliveryAddress } from '~/utils/checkoutAddress'

const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const L = (en: string, persian: string) => fa.value ? persian : en
const api = useCommerceApi()
const cart = useCommerceCart()
const account = useAccount()
const items = computed<CommerceCartLine[]>(() => cart.cart.value?.data.items ?? [])
const subtotal = computed(() => cart.cart.value?.data.subtotal_toman ?? '0')
const count = computed(() => cart.cart.value?.data.count ?? 0)
const hasStockProblems = computed(() => cart.cart.value?.data.has_inventory_issues ?? false)
const needsDelivery = computed(() => items.value.some(item => item.kind === 'physical'))
const money = (amount: string) => formatToman(amount, fa.value ? 'fa' : 'en')
const title = (line: CommerceCartLine) => fa.value ? line.title_fa : (line.title_en || line.title_fa)

const address = reactive<DeliveryAddress>({
  recipient_name: '',
  phone: '',
  province: '',
  city: '',
  address: '',
  postal_code: '',
  delivery_note: '',
})
const attempted = ref(false)
const checkingLatest = ref(true)
const refreshedOnEntry = ref(false)
const submitting = ref(false)
const errorMessage = ref('')
const paymentMethod = ref<'sandbox' | 'bank'>('sandbox')
const idempotencyKey = ref('')

watch(() => account.user.value, user => {
  if (!user) return
  if (!address.recipient_name) address.recipient_name = [user.firstName, user.lastName].filter(Boolean).join(' ')
  if (!address.phone) address.phone = user.phone
}, { immediate: true })

async function refreshCart() {
  if (cart.busy.value) return
  checkingLatest.value = true
  refreshedOnEntry.value = false
  errorMessage.value = ''
  try {
    await cart.refresh()
    refreshedOnEntry.value = !!cart.cart.value && !cart.error.value
  } finally {
    checkingLatest.value = false
  }
}

let stopReadyWatch: (() => void) | undefined
let initialCheckStarted = false
onMounted(() => {
  stopReadyWatch = watch(
    [account.initialized, account.loading, cart.busy],
    ([initialized, accountLoading, cartBusy]) => {
      if (initialized && !accountLoading && !cartBusy && !initialCheckStarted) {
        initialCheckStarted = true
        stopReadyWatch?.()
        void refreshCart()
      }
    },
    { immediate: true },
  )
})
onBeforeUnmount(() => stopReadyWatch?.())

const normalizedAddress = computed(() => normalizeDeliveryAddress(address))
const addressValid = computed(() => validDeliveryAddress(normalizedAddress.value))
const shippingAddress = computed(() => needsDelivery.value ? normalizedAddress.value : null)

// Keep the same idempotency key if the network fails after the server has
// created the order. A changed cart, stock snapshot or address starts a new intent.
const checkoutIntent = computed(() => JSON.stringify({
  customer_id: account.user.value?.id ?? null,
  items: items.value.map(line => [
    line.variant_id, line.quantity, line.unit_price_toman,
    line.available_units, line.is_available,
  ]),
  shipping_address: shippingAddress.value,
}))
watch(checkoutIntent, () => { idempotencyKey.value = '' })
function checkoutIdempotencyKey() {
  if (!idempotencyKey.value) idempotencyKey.value = 'dz-stage10-' + crypto.randomUUID()
  return idempotencyKey.value
}
const authenticated = computed(() =>
  account.isReal && account.initialized.value && !account.loading.value && !!account.user.value,
)
const canSubmit = computed(() =>
  authenticated.value && refreshedOnEntry.value && !checkingLatest.value &&
  !cart.busy.value && !cart.error.value && items.value.length > 0 &&
  paymentMethod.value === 'sandbox' && !submitting.value,
)

async function submitOrder() {
  attempted.value = true
  errorMessage.value = ''
  if (!canSubmit.value || (needsDelivery.value && !addressValid.value) || hasStockProblems.value) return
  submitting.value = true
  try {
    const result = await api.fetch<{ data: { id: string } }>(
      api.endpoint('/api/v1/sandbox/orders'),
      {
        method: 'POST',
        body: {
          idempotency_key: checkoutIdempotencyKey(),
          expected_subtotal_toman: subtotal.value,
          shipping_address: shippingAddress.value,
        },
      },
    )
    await navigateTo('/checkout/confirmation/' + encodeURIComponent(result.data.id))
  } catch (error: unknown) {
    const detail = error as { data?: { statusCode?: number; statusMessage?: string } }
    const status = detail.data?.statusCode
    if (status === 401) {
      errorMessage.value = L('Sign in to place a sandbox order.', 'برای ثبت سفارش آزمایشی ابتدا وارد حساب کاربری شو.')
    } else if (status === 409) {
      errorMessage.value = L('Your cart, price or stock changed. Refresh the cart and review it again.', 'سبد خرید، قیمت یا موجودی تغییر کرده است. سبد را تازه‌سازی و دوباره بررسی کن.')
      await refreshCart()
    } else if (status === 404) {
      errorMessage.value = L('Sandbox checkout is available only on the local disposable test environment.', 'تسویه آزمایشی فقط در محیط تست محلی و دیتابیس موقت فعال است.')
    } else {
      errorMessage.value = detail.data?.statusMessage || L('The sandbox order could not be created.', 'ثبت سفارش آزمایشی انجام نشد.')
    }
  } finally {
    submitting.value = false
  }
}

useSeoMeta({
  title: () => L('Sandbox checkout | DropZone', 'تسویه آزمایشی | دراپ‌زون'),
  description: () => L('Review delivery details and create a sandbox-only order.', 'بررسی اطلاعات ارسال و ثبت سفارش آزمایشی.'),
  robots: 'noindex,nofollow',
})
</script>

<template>
  <section class="dz-checkout-flow" :dir="fa ? 'rtl' : 'ltr'" aria-labelledby="dz-checkout-flow-title">
    <header class="dz-checkout-flow-hero">
      <div>
        <span class="dz-checkout-flow-kicker"><StoreIcon name="shield" :size="16" /> {{ L('DROPZONE / SANDBOX CHECKOUT', 'دراپ‌زون / تسویه آزمایشی') }}</span>
        <h2 id="dz-checkout-flow-title">{{ L('Almost ready for your next upgrade', 'برای ارتقای بعدی تقریباً آماده‌ای') }}</h2>
        <p>{{ L('Confirm the recipient and review your items. This creates a test order only; no real payment or shipment is started.', 'مشخصات گیرنده را تکمیل و محصولات را بررسی کن. این فرایند فقط سفارش آزمایشی می‌سازد و هیچ پرداخت یا ارسالی واقعی انجام نمی‌شود.') }}</p>
      </div>
      <span class="dz-checkout-flow-badge"><StoreIcon name="package" :size="15" /> {{ L('TEST MODE', 'حالت آزمایشی') }}</span>
    </header>

    <div v-if="checkingLatest || account.loading.value || !account.initialized.value" class="dz-checkout-flow-notice" role="status">
      <StoreIcon name="package" :size="22" />
      <div><strong>{{ L('Preparing your checkout', 'در حال آماده‌سازی تسویه‌حساب') }}</strong><p>{{ L('Verifying your account and the latest cart prices.', 'حساب کاربری و آخرین قیمت‌های سبد در حال بررسی است.') }}</p></div>
    </div>

    <div v-else-if="!authenticated" class="dz-checkout-flow-notice" role="status">
      <StoreIcon name="user" :size="24" />
      <div>
        <strong>{{ L('Sign in to continue', 'برای ادامه وارد حساب کاربری شو') }}</strong>
        <p>{{ L('Sandbox orders are available only to an authenticated customer account.', 'ثبت سفارش آزمایشی فقط برای حساب کاربری واردشده امکان‌پذیر است.') }}</p>
        <Button class="dz-checkout-flow-link" to="/login?redirect=%2Fcheckout" variant="outline" size="sm">{{ L('Sign in', 'ورود به حساب') }}</Button>
      </div>
    </div>

    <div v-else-if="cart.error.value || !refreshedOnEntry" class="dz-checkout-flow-notice" role="alert">
      <StoreIcon name="shield" :size="24" />
      <div>
        <strong>{{ L('The latest cart could not be verified', 'آخرین وضعیت سبد خرید تأیید نشد') }}</strong>
        <p>{{ L('Do not use cached prices or stock information. Try again before continuing.', 'به قیمت و موجودی ذخیره‌شده اعتماد نکن. قبل از ادامه دوباره تلاش کن.') }}</p>
        <Button type="button" class="dz-checkout-flow-link" :disabled="cart.busy.value" @click="refreshCart" variant="outline" size="sm">{{ L('Refresh cart', 'تازه‌سازی سبد') }}</Button>
      </div>
    </div>

    <div v-else-if="!items.length" class="dz-checkout-flow-notice">
      <StoreIcon name="cart" :size="24" />
      <div>
        <strong>{{ L('Your cart is empty', 'سبد خرید خالی است') }}</strong>
        <p>{{ L('Add a product before starting checkout.', 'برای شروع تسویه‌حساب ابتدا محصولی به سبد اضافه کن.') }}</p>
        <Button class="dz-checkout-flow-link" to="/shop" variant="outline" size="sm">{{ L('Browse products', 'مشاهده فروشگاه') }}</Button>
      </div>
    </div>

    <div v-else class="dz-checkout-flow-layout">
      <form class="dz-checkout-flow-main" novalidate @submit.prevent="submitOrder">
        <section class="dz-checkout-flow-card">
          <div class="dz-checkout-flow-section-head">
            <span class="dz-checkout-flow-step">01</span>
            <div><h3>{{ L('Delivery information', 'اطلاعات تحویل') }}</h3><p>{{ L('Who should receive this order?', 'سفارش به چه کسی تحویل داده شود؟') }}</p></div>
          </div>

          <template v-if="needsDelivery">
            <div class="dz-checkout-flow-fields">
              <label>
                {{ L('Recipient full name', 'نام و نام خانوادگی گیرنده') }}
                <input v-model.trim="address.recipient_name" autocomplete="name" maxlength="100" required :placeholder="L('Full name', 'نام کامل')" >
              </label>
              <label>
                {{ L('Mobile number', 'شماره موبایل') }}
                <input v-model.trim="address.phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" maxlength="24" required placeholder="09123456789" >
              </label>
              <label>
                {{ L('Province', 'استان') }}
                <input v-model.trim="address.province" autocomplete="address-level1" maxlength="80" required :placeholder="L('Province', 'استان')" >
              </label>
              <label>
                {{ L('City', 'شهر') }}
                <input v-model.trim="address.city" autocomplete="address-level2" maxlength="80" required :placeholder="L('City', 'شهر')" >
              </label>
              <label class="wide">
                {{ L('Full delivery address', 'نشانی کامل') }}
                <textarea v-model.trim="address.address" rows="3" autocomplete="street-address" maxlength="500" required :placeholder="L('Street, alley, building, unit…', 'خیابان، کوچه، پلاک، واحد…')" />
              </label>
              <label>
                {{ L('Postal code (optional)', 'کد پستی (اختیاری)') }}
                <input v-model.trim="address.postal_code" inputmode="numeric" autocomplete="postal-code" dir="ltr" maxlength="20" placeholder="1234567890" >
              </label>
              <label class="wide">
                {{ L('Delivery note (optional)', 'توضیحات تحویل (اختیاری)') }}
                <textarea v-model.trim="address.delivery_note" rows="2" maxlength="500" :placeholder="L('Extra directions for the courier', 'توضیحات تکمیلی برای تحویل')" />
              </label>
            </div>
            <p v-if="attempted && !addressValid" class="dz-checkout-flow-error" role="alert">{{ L('Complete the recipient, phone, province, city and address fields. Check the postal code if entered.', 'نام گیرنده، موبایل، استان، شهر و نشانی را کامل کن. در صورت وارد کردن کد پستی، آن را بررسی کن.') }}</p>
          </template>
          <div v-else class="dz-checkout-flow-digital">
            <StoreIcon name="download" :size="22" />
            <div><strong>{{ L('Digital products', 'محصولات دیجیتال') }}</strong><p>{{ L('No delivery address is needed for the items in this cart.', 'محصولات این سبد نیازی به نشانی ارسال ندارند.') }}</p></div>
          </div>
          <p class="dz-checkout-flow-privacy">{{ L('Your address is saved only with this sandbox test order. Do not use sensitive or real personal information in a test environment.', 'نشانی فقط همراه همین سفارش آزمایشی ذخیره می‌شود. در محیط تست از اطلاعات حساس یا واقعی استفاده نکن.') }}</p>
        </section>

        <section class="dz-checkout-flow-card">
          <div class="dz-checkout-flow-section-head">
            <span class="dz-checkout-flow-step">02</span>
            <div><h3>{{ L('Payment method', 'روش پرداخت') }}</h3><p>{{ L('Choose the available test flow.', 'روش در دسترس در محیط آزمایشی را انتخاب کن.') }}</p></div>
          </div>
          <div class="dz-checkout-flow-methods">
            <label class="dz-checkout-flow-method" :class="{ selected: paymentMethod === 'sandbox' }">
              <input v-model="paymentMethod" type="radio" value="sandbox" >
              <span class="dz-checkout-flow-method-icon"><StoreIcon name="package" :size="21" /></span>
              <span class="dz-checkout-flow-method-copy"><strong>{{ L('Create test order — no payment', 'ثبت سفارش آزمایشی — بدون پرداخت') }}</strong><small>{{ L('Creates a pending order and reserves stock in the disposable sandbox database.', 'یک سفارش در انتظار می‌سازد و موجودی را فقط در دیتابیس موقت رزرو می‌کند.') }}</small></span>
              <span class="dz-checkout-flow-method-tag">{{ L('Available', 'فعال') }}</span>
            </label>
            <label class="dz-checkout-flow-method disabled" aria-disabled="true">
              <input type="radio" value="bank" disabled >
              <span class="dz-checkout-flow-method-icon"><StoreIcon name="card" :size="21" /></span>
              <span class="dz-checkout-flow-method-copy"><strong>{{ L('Bank gateway', 'درگاه بانکی') }}</strong><small>{{ L('Real payment is not connected and cannot be selected.', 'پرداخت واقعی متصل نیست و قابل انتخاب نیست.') }}</small></span>
              <span class="dz-checkout-flow-method-tag">{{ L('Coming soon', 'به‌زودی') }}</span>
            </label>
          </div>
        </section>

        <div v-if="errorMessage" class="dz-checkout-flow-error-box" role="alert">{{ errorMessage }}</div>
        <div v-if="attempted && hasStockProblems" class="dz-checkout-flow-error-box" role="alert">{{ L('One or more products are no longer available in the selected quantity. Return to the cart and update it.', 'موجودی یک یا چند محصول برای تعداد انتخابی کافی نیست. به سبد خرید برگرد و آن را اصلاح کن.') }}</div>
        <Button class="dz-checkout-flow-submit" type="submit" :disabled="!canSubmit" variant="primary" block>
          <StoreIcon v-if="!submitting" name="shield" :size="19" />
          <StoreIcon v-else name="package" :size="19" />
          {{ submitting ? L('Creating test order…', 'در حال ثبت سفارش آزمایشی…') : L('Create sandbox order', 'ثبت سفارش آزمایشی') }}
        </Button>
        <p class="dz-checkout-flow-disclaimer">{{ L('No card details are requested. No real payment, shipment or customer charge will occur.', 'اطلاعات کارت بانکی دریافت نمی‌شود و هیچ پرداخت، ارسال یا برداشت وجه واقعی انجام نخواهد شد.') }}</p>
      </form>

      <aside class="dz-checkout-flow-summary">
        <section class="dz-checkout-flow-card">
          <div class="dz-checkout-flow-summary-head"><h3>{{ L('Order summary', 'خلاصه سفارش') }}</h3><span>{{ count.toLocaleString(fa ? 'fa-IR' : 'en-US') }} {{ L('items', 'عدد') }}</span></div>
          <article v-for="line in items" :key="line.variant_id" class="dz-checkout-flow-item">
            <NuxtLink :to="'/products/' + line.slug" class="dz-checkout-flow-thumb">
              <img :src="api.mediaUrl(line.image_url) || '/images/catalog/setup.svg'" :alt="title(line)" width="72" height="72" loading="lazy" >
            </NuxtLink>
            <div class="dz-checkout-flow-item-copy">
              <NuxtLink :to="'/products/' + line.slug"><strong>{{ title(line) }}</strong></NuxtLink>
              <small>{{ line.variant_title }} · {{ L('Qty', 'تعداد') }} {{ line.quantity }}</small>
              <small :class="{ unavailable: !line.is_available }">{{ line.is_available ? L('Available', 'موجود') : L('Unavailable', 'ناموجود') }}</small>
            </div>
            <b dir="ltr">{{ money(line.line_total_toman) }}</b>
          </article>
          <div class="dz-checkout-flow-totals">
            <div><span>{{ L('Products subtotal', 'جمع محصولات') }}</span><strong dir="ltr">{{ money(subtotal) }} {{ L('toman', 'تومان') }}</strong></div>
            <div><span>{{ L('Shipping', 'هزینه ارسال') }}</span><strong>{{ needsDelivery ? L('To be quoted', 'پس از استعلام') : L('Not required', 'ندارد') }}</strong></div>
            <div class="grand"><span>{{ L('Final payable amount', 'مبلغ نهایی قابل پرداخت') }}</span><strong>{{ needsDelivery ? L('Pending shipping quote', 'در انتظار محاسبه ارسال') : money(subtotal) + ' ' + L('toman', 'تومان') }}</strong></div>
          </div>
          <div class="dz-checkout-flow-stock">
            <StoreIcon name="package" :size="19" />
            <span>{{ L('Stock is reserved only after the sandbox order is created.', 'موجودی فقط پس از ثبت سفارش آزمایشی رزرو می‌شود.') }}</span>
          </div>
          <Button class="dz-checkout-flow-edit" to="/cart" variant="ghost" size="sm"><StoreIcon name="left" :size="16" /> {{ L('Edit cart', 'ویرایش سبد خرید') }}</Button>
        </section>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.dz-checkout-flow { display:grid; gap:20px; color:var(--color-foreground); }
.dz-checkout-flow-hero { display:flex; align-items:flex-start; justify-content:space-between; gap:22px; padding:clamp(20px,3vw,34px); border:1px solid var(--color-info-shade-45); border-radius:20px; background:radial-gradient(circle at 8% 0%,color-mix(in srgb, var(--color-info-shade-45) 26.67%, transparent),transparent 38%),linear-gradient(125deg,var(--color-surface),var(--color-primary-foreground) 68%,var(--color-surface)); box-shadow:0 18px 60px color-mix(in srgb, var(--color-black) 40%, transparent); }
.dz-checkout-flow-kicker { display:inline-flex; align-items:center; gap:9px; color:var(--color-info-tint-50); font-size:11px; font-weight:850; letter-spacing:.08em; }
.dz-checkout-flow-hero h2 { margin:14px 0 10px; font-size:clamp(23px,3vw,34px); font-weight:850; line-height:1.3; }
.dz-checkout-flow-hero p { max-width:760px; margin:0; color:var(--color-muted); font-size:13px; line-height:1.9; }
.dz-checkout-flow-badge { display:inline-flex; align-items:center; gap:7px; flex:none; border:1px solid var(--color-info-shade-75); border-radius:999px; padding:8px 12px; color:var(--color-info-tint-75); background:color-mix(in srgb, var(--color-info-shade-45) 13.33%, transparent); font-size:10px; font-weight:850; letter-spacing:.06em; }
.dz-checkout-flow-layout { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(300px,.8fr); align-items:start; gap:20px; }
.dz-checkout-flow-main,.dz-checkout-flow-summary { display:grid; gap:18px; min-width:0; }
.dz-checkout-flow-card,.dz-checkout-flow-notice { min-width:0; border:1px solid var(--color-info-shade-30); border-radius:18px; padding:clamp(17px,2.5vw,27px); background:linear-gradient(145deg,var(--color-surface),var(--color-primary-foreground)); box-shadow:0 14px 45px color-mix(in srgb, var(--color-black) 33.33%, transparent); }
.dz-checkout-flow-section-head { display:flex; align-items:center; gap:13px; margin-bottom:22px; }
.dz-checkout-flow-step { display:grid; place-items:center; width:40px; height:40px; flex:none; border:1px solid var(--color-info-shade-75); border-radius:12px; color:var(--color-info-tint-75); background:color-mix(in srgb, var(--color-info-shade-45) 14.51%, transparent); font-size:13px; font-weight:900; }
.dz-checkout-flow-section-head h3,.dz-checkout-flow-summary-head h3 { margin:0; color:var(--color-white); font-size:19px; font-weight:820; }
.dz-checkout-flow-section-head p { margin:5px 0 0; color:var(--color-info); font-size:12px; line-height:1.6; }
.dz-checkout-flow-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:17px; }
.dz-checkout-flow-fields label { display:grid; gap:8px; color:var(--color-foreground); font-size:12px; font-weight:750; }
.dz-checkout-flow-fields .wide { grid-column:1/-1; }
.dz-checkout-flow-fields input,.dz-checkout-flow-fields textarea { width:100%; min-width:0; border:1px solid var(--color-info-shade-45); border-radius:11px; background:var(--color-background); color:var(--color-white); padding:13px 14px; font:inherit; font-weight:500; outline:none; transition:border-color .18s,box-shadow .18s; }
.dz-checkout-flow-fields input:focus,.dz-checkout-flow-fields textarea:focus { border-color:var(--color-info-tint-25); box-shadow:0 0 0 3px color-mix(in srgb, var(--color-info-tint-25) 13.33%, transparent); }
.dz-checkout-flow-fields input::placeholder,.dz-checkout-flow-fields textarea::placeholder { color:var(--color-info-shade-75); }
.dz-checkout-flow-digital { display:flex; align-items:center; gap:13px; border:1px solid var(--color-info-shade-60); border-radius:13px; padding:16px; color:var(--color-info-tint-75); background:color-mix(in srgb, var(--color-info-shade-30) 13.33%, transparent); }
.dz-checkout-flow-digital p { margin:5px 0 0; color:var(--color-muted); font-size:12px; line-height:1.7; }
.dz-checkout-flow-privacy,.dz-checkout-flow-disclaimer { color:var(--color-info-shade-90); font-size:11px; line-height:1.8; }
.dz-checkout-flow-privacy { margin:18px 0 0; }
.dz-checkout-flow-methods { display:grid; gap:11px; }
.dz-checkout-flow-method { display:flex; align-items:center; gap:12px; min-width:0; padding:14px; border:1px solid var(--color-info-shade-45); border-radius:13px; background:var(--color-primary-foreground); cursor:pointer; }
.dz-checkout-flow-method.selected { border-color:var(--color-info-shade-90); background:linear-gradient(100deg,color-mix(in srgb, var(--color-info-shade-45) 13.33%, transparent),var(--color-primary-foreground)); box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--color-info-shade-90) 13.33%, transparent); }
.dz-checkout-flow-method.disabled { opacity:.55; cursor:not-allowed; }
.dz-checkout-flow-method input { width:17px; height:17px; accent-color:var(--color-info-shade-90); flex:none; }
.dz-checkout-flow-method-icon { display:grid; place-items:center; width:38px; height:38px; flex:none; border-radius:11px; color:var(--color-info-tint-50); background:color-mix(in srgb, var(--color-info-shade-45) 20.78%, transparent); }
.dz-checkout-flow-method-copy { display:grid; gap:5px; flex:1; min-width:0; }
.dz-checkout-flow-method-copy strong { font-size:12px; color:var(--color-foreground); }
.dz-checkout-flow-method-copy small { color:var(--color-info); font-size:11px; line-height:1.65; }
.dz-checkout-flow-method-tag { flex:none; color:var(--color-info-tint-50); font-size:10px; font-weight:800; }
.dz-checkout-flow-method.disabled .dz-checkout-flow-method-tag { color:var(--color-neutral-80); }
.dz-checkout-flow-disclaimer { margin:-8px 0 0; text-align:center; }
.dz-checkout-flow-error { margin:15px 0 0; color:var(--color-danger-tint-50); font-size:12px; line-height:1.8; }
.dz-checkout-flow-error-box { padding:13px 15px; border:1px solid var(--color-danger-shade-60); border-radius:11px; color:var(--color-danger-tint-50); background:color-mix(in srgb, var(--color-danger-shade-30) 20%, transparent); font-size:12px; line-height:1.8; }
.dz-checkout-flow-summary { position:sticky; top:110px; }
.dz-checkout-flow-summary-head { display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:12px; }
.dz-checkout-flow-summary-head span { color:var(--color-info); font-size:11px; }
.dz-checkout-flow-item { display:flex; align-items:center; gap:11px; padding:13px 0; border-bottom:1px solid var(--color-info-shade-30); }
.dz-checkout-flow-thumb { display:grid; place-items:center; width:64px; height:64px; flex:none; border:1px solid var(--color-info-shade-30); border-radius:11px; background:var(--color-background); overflow:hidden; }
.dz-checkout-flow-thumb img { width:100%; height:100%; object-fit:contain; }
.dz-checkout-flow-item-copy { display:grid; gap:5px; flex:1; min-width:0; }
.dz-checkout-flow-item-copy a { color:var(--color-foreground); }
.dz-checkout-flow-item-copy strong { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12px; }
.dz-checkout-flow-item-copy small { color:var(--color-info); font-size:10px; }
.dz-checkout-flow-item-copy small.unavailable { color:var(--color-danger-tint-50); }
.dz-checkout-flow-item b { flex:none; color:var(--color-foreground); font-size:11px; white-space:nowrap; }
.dz-checkout-flow-totals { display:grid; gap:14px; padding-top:19px; }
.dz-checkout-flow-totals > div { display:flex; justify-content:space-between; align-items:flex-start; gap:15px; color:var(--color-muted); font-size:12px; }
.dz-checkout-flow-totals strong { color:var(--color-foreground); text-align:end; font-size:12px; }
.dz-checkout-flow-totals .grand { padding-top:15px; border-top:1px solid var(--color-info-shade-30); color:var(--color-foreground); font-weight:850; }
.dz-checkout-flow-totals .grand strong { color:var(--color-info-tint-75); max-width:55%; }
.dz-checkout-flow-stock { display:flex; align-items:flex-start; gap:9px; margin-top:19px; padding:12px; border:1px solid var(--color-info-shade-45); border-radius:11px; color:var(--color-info-tint-50); background:color-mix(in srgb, var(--color-info-shade-30) 14.9%, transparent); font-size:10px; line-height:1.7; }
.dz-checkout-flow-stock svg { flex:none; }
.dz-checkout-flow-edit { margin-top:17px; }
.dz-checkout-flow-notice { display:flex; align-items:flex-start; gap:14px; max-width:760px; color:var(--color-info-tint-75); }
.dz-checkout-flow-notice > svg { flex:none; }
.dz-checkout-flow-notice strong { color:var(--color-foreground); font-size:14px; }
.dz-checkout-flow-notice p { margin:6px 0 0; color:var(--color-muted); font-size:12px; line-height:1.8; }
.dz-checkout-flow-link { margin-top:12px; }
@media (max-width:900px) { .dz-checkout-flow-layout { grid-template-columns:1fr; }.dz-checkout-flow-summary { position:static; }.dz-checkout-flow-summary { order:-1; } }
@media (max-width:560px) { .dz-checkout-flow-hero { flex-direction:column; }.dz-checkout-flow-fields { grid-template-columns:1fr; }.dz-checkout-flow-fields .wide { grid-column:auto; }.dz-checkout-flow-method { align-items:flex-start; flex-wrap:wrap; }.dz-checkout-flow-method-tag { margin-inline-start:auto; }.dz-checkout-flow-submit { width:100%; }.dz-checkout-flow-item { flex-wrap:wrap; }.dz-checkout-flow-item b { margin-inline-start:auto; } }
</style>
