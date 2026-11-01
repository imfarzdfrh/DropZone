<script setup lang="ts">
import { formatToman } from '~/utils/commerce'
import type { CommerceCartLine } from '~/types/commerce'

interface DeliveryAddress {
  recipient_name: string
  phone: string
  province: string
  city: string
  address: string
  postal_code: string
  delivery_note: string
}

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

const normalizedDigits = (value: string) => value.replace(/[۰-۹٠-٩]/g, digit => {
  const faDigits = '۰۱۲۳۴۵۶۷۸۹'
  const arDigits = '٠١٢٣٤٥٦٧٨٩'
  const index = faDigits.indexOf(digit)
  return String(index >= 0 ? index : arDigits.indexOf(digit))
})
const normalizedPhone = computed(() => normalizedDigits(address.phone).replace(/[()\s-]/g, ''))
const normalizedPostal = computed(() => normalizedDigits(address.postal_code).replace(/[\s-]/g, ''))
const addressValid = computed(() =>
  address.recipient_name.trim().length >= 2 &&
  /^\+?[0-9]{8,16}$/.test(normalizedPhone.value) &&
  address.province.trim().length >= 2 &&
  address.city.trim().length >= 2 &&
  address.address.trim().length >= 8 &&
  (!normalizedPostal.value || /^[0-9]{5,12}$/.test(normalizedPostal.value)),
)

const shippingAddress = computed(() => needsDelivery.value ? {
  recipient_name: address.recipient_name.trim(),
  phone: normalizedPhone.value,
  province: address.province.trim(),
  city: address.city.trim(),
  address: address.address.trim(),
  postal_code: normalizedPostal.value || null,
  delivery_note: address.delivery_note.trim() || null,
} : null)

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
        <NuxtLink class="dz-checkout-flow-link" to="/login?redirect=%2Fcheckout">{{ L('Sign in', 'ورود به حساب') }}</NuxtLink>
      </div>
    </div>

    <div v-else-if="cart.error.value || !refreshedOnEntry" class="dz-checkout-flow-notice" role="alert">
      <StoreIcon name="shield" :size="24" />
      <div>
        <strong>{{ L('The latest cart could not be verified', 'آخرین وضعیت سبد خرید تأیید نشد') }}</strong>
        <p>{{ L('Do not use cached prices or stock information. Try again before continuing.', 'به قیمت و موجودی ذخیره‌شده اعتماد نکن. قبل از ادامه دوباره تلاش کن.') }}</p>
        <button type="button" class="dz-checkout-flow-link" :disabled="cart.busy.value" @click="refreshCart">{{ L('Refresh cart', 'تازه‌سازی سبد') }}</button>
      </div>
    </div>

    <div v-else-if="!items.length" class="dz-checkout-flow-notice">
      <StoreIcon name="cart" :size="24" />
      <div>
        <strong>{{ L('Your cart is empty', 'سبد خرید خالی است') }}</strong>
        <p>{{ L('Add a product before starting checkout.', 'برای شروع تسویه‌حساب ابتدا محصولی به سبد اضافه کن.') }}</p>
        <NuxtLink class="dz-checkout-flow-link" to="/shop">{{ L('Browse products', 'مشاهده فروشگاه') }}</NuxtLink>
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
                <input v-model.trim="address.recipient_name" autocomplete="name" maxlength="100" required :placeholder="L('Full name', 'نام کامل')" />
              </label>
              <label>
                {{ L('Mobile number', 'شماره موبایل') }}
                <input v-model.trim="address.phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" maxlength="24" required placeholder="09123456789" />
              </label>
              <label>
                {{ L('Province', 'استان') }}
                <input v-model.trim="address.province" autocomplete="address-level1" maxlength="80" required :placeholder="L('Province', 'استان')" />
              </label>
              <label>
                {{ L('City', 'شهر') }}
                <input v-model.trim="address.city" autocomplete="address-level2" maxlength="80" required :placeholder="L('City', 'شهر')" />
              </label>
              <label class="wide">
                {{ L('Full delivery address', 'نشانی کامل') }}
                <textarea v-model.trim="address.address" rows="3" autocomplete="street-address" maxlength="500" required :placeholder="L('Street, alley, building, unit…', 'خیابان، کوچه، پلاک، واحد…')" />
              </label>
              <label>
                {{ L('Postal code (optional)', 'کد پستی (اختیاری)') }}
                <input v-model.trim="address.postal_code" inputmode="numeric" autocomplete="postal-code" dir="ltr" maxlength="20" placeholder="1234567890" />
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
              <input v-model="paymentMethod" type="radio" value="sandbox" />
              <span class="dz-checkout-flow-method-icon"><StoreIcon name="package" :size="21" /></span>
              <span class="dz-checkout-flow-method-copy"><strong>{{ L('Create test order — no payment', 'ثبت سفارش آزمایشی — بدون پرداخت') }}</strong><small>{{ L('Creates a pending order and reserves stock in the disposable sandbox database.', 'یک سفارش در انتظار می‌سازد و موجودی را فقط در دیتابیس موقت رزرو می‌کند.') }}</small></span>
              <span class="dz-checkout-flow-method-tag">{{ L('Available', 'فعال') }}</span>
            </label>
            <label class="dz-checkout-flow-method disabled" aria-disabled="true">
              <input type="radio" value="bank" disabled />
              <span class="dz-checkout-flow-method-icon"><StoreIcon name="card" :size="21" /></span>
              <span class="dz-checkout-flow-method-copy"><strong>{{ L('Bank gateway', 'درگاه بانکی') }}</strong><small>{{ L('Real payment is not connected and cannot be selected.', 'پرداخت واقعی متصل نیست و قابل انتخاب نیست.') }}</small></span>
              <span class="dz-checkout-flow-method-tag">{{ L('Coming soon', 'به‌زودی') }}</span>
            </label>
          </div>
        </section>

        <div v-if="errorMessage" class="dz-checkout-flow-error-box" role="alert">{{ errorMessage }}</div>
        <div v-if="attempted && hasStockProblems" class="dz-checkout-flow-error-box" role="alert">{{ L('One or more products are no longer available in the selected quantity. Return to the cart and update it.', 'موجودی یک یا چند محصول برای تعداد انتخابی کافی نیست. به سبد خرید برگرد و آن را اصلاح کن.') }}</div>
        <button class="dz-checkout-flow-submit" type="submit" :disabled="!canSubmit">
          <StoreIcon v-if="!submitting" name="shield" :size="19" />
          <StoreIcon v-else name="package" :size="19" />
          {{ submitting ? L('Creating test order…', 'در حال ثبت سفارش آزمایشی…') : L('Create sandbox order', 'ثبت سفارش آزمایشی') }}
        </button>
        <p class="dz-checkout-flow-disclaimer">{{ L('No card details are requested. No real payment, shipment or customer charge will occur.', 'اطلاعات کارت بانکی دریافت نمی‌شود و هیچ پرداخت، ارسال یا برداشت وجه واقعی انجام نخواهد شد.') }}</p>
      </form>

      <aside class="dz-checkout-flow-summary">
        <section class="dz-checkout-flow-card">
          <div class="dz-checkout-flow-summary-head"><h3>{{ L('Order summary', 'خلاصه سفارش') }}</h3><span>{{ count.toLocaleString(fa ? 'fa-IR' : 'en-US') }} {{ L('items', 'عدد') }}</span></div>
          <article v-for="line in items" :key="line.variant_id" class="dz-checkout-flow-item">
            <NuxtLink :to="'/products/' + line.slug" class="dz-checkout-flow-thumb">
              <img :src="api.mediaUrl(line.image_url) || '/images/catalog/setup.svg'" :alt="title(line)" width="72" height="72" loading="lazy" />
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
          <NuxtLink class="dz-checkout-flow-edit" to="/cart"><StoreIcon name="left" :size="16" /> {{ L('Edit cart', 'ویرایش سبد خرید') }}</NuxtLink>
        </section>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.dz-checkout-flow { display:grid; gap:20px; color:#edf5ff; }
.dz-checkout-flow-hero { display:flex; align-items:flex-start; justify-content:space-between; gap:22px; padding:clamp(20px,3vw,34px); border:1px solid #315d70; border-radius:20px; background:radial-gradient(circle at 8% 0%,#1b607044,transparent 38%),linear-gradient(125deg,#102735,#111c2a 68%,#192033); box-shadow:0 18px 60px #02071266; }
.dz-checkout-flow-kicker { display:inline-flex; align-items:center; gap:9px; color:#8cebdc; font-size:11px; font-weight:850; letter-spacing:.08em; }
.dz-checkout-flow-hero h2 { margin:14px 0 10px; font-size:clamp(23px,3vw,34px); font-weight:850; line-height:1.3; }
.dz-checkout-flow-hero p { max-width:760px; margin:0; color:#b8cbd8; font-size:13px; line-height:1.9; }
.dz-checkout-flow-badge { display:inline-flex; align-items:center; gap:7px; flex:none; border:1px solid #4c9c91; border-radius:999px; padding:8px 12px; color:#9ff2df; background:#1b6a5c22; font-size:10px; font-weight:850; letter-spacing:.06em; }
.dz-checkout-flow-layout { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(300px,.8fr); align-items:start; gap:20px; }
.dz-checkout-flow-main,.dz-checkout-flow-summary { display:grid; gap:18px; min-width:0; }
.dz-checkout-flow-card,.dz-checkout-flow-notice { min-width:0; border:1px solid #314958; border-radius:18px; padding:clamp(17px,2.5vw,27px); background:linear-gradient(145deg,#152633,#101b28); box-shadow:0 14px 45px #03081355; }
.dz-checkout-flow-section-head { display:flex; align-items:center; gap:13px; margin-bottom:22px; }
.dz-checkout-flow-step { display:grid; place-items:center; width:40px; height:40px; flex:none; border:1px solid #3e9d98; border-radius:12px; color:#9df2df; background:#1b6a5c25; font-size:13px; font-weight:900; }
.dz-checkout-flow-section-head h3,.dz-checkout-flow-summary-head h3 { margin:0; color:#f4f8ff; font-size:19px; font-weight:820; }
.dz-checkout-flow-section-head p { margin:5px 0 0; color:#9fb2c2; font-size:12px; line-height:1.6; }
.dz-checkout-flow-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:17px; }
.dz-checkout-flow-fields label { display:grid; gap:8px; color:#d9e5f0; font-size:12px; font-weight:750; }
.dz-checkout-flow-fields .wide { grid-column:1/-1; }
.dz-checkout-flow-fields input,.dz-checkout-flow-fields textarea { width:100%; min-width:0; border:1px solid #40596b; border-radius:11px; background:#0c1722; color:#f6fbff; padding:13px 14px; font:inherit; font-weight:500; outline:none; transition:border-color .18s,box-shadow .18s; }
.dz-checkout-flow-fields input:focus,.dz-checkout-flow-fields textarea:focus { border-color:#55d7c6; box-shadow:0 0 0 3px #55d7c622; }
.dz-checkout-flow-fields input::placeholder,.dz-checkout-flow-fields textarea::placeholder { color:#718596; }
.dz-checkout-flow-digital { display:flex; align-items:center; gap:13px; border:1px solid #32786f; border-radius:13px; padding:16px; color:#a4eee0; background:#15534b22; }
.dz-checkout-flow-digital p { margin:5px 0 0; color:#b5d4d3; font-size:12px; line-height:1.7; }
.dz-checkout-flow-privacy,.dz-checkout-flow-disclaimer { color:#8ea4b4; font-size:11px; line-height:1.8; }
.dz-checkout-flow-privacy { margin:18px 0 0; }
.dz-checkout-flow-methods { display:grid; gap:11px; }
.dz-checkout-flow-method { display:flex; align-items:center; gap:12px; min-width:0; padding:14px; border:1px solid #3b5668; border-radius:13px; background:#0f1d29; cursor:pointer; }
.dz-checkout-flow-method.selected { border-color:#4dbcae; background:linear-gradient(100deg,#1a635422,#0f1d29); box-shadow:inset 0 0 0 1px #4dbcae22; }
.dz-checkout-flow-method.disabled { opacity:.55; cursor:not-allowed; }
.dz-checkout-flow-method input { width:17px; height:17px; accent-color:#48c5b4; flex:none; }
.dz-checkout-flow-method-icon { display:grid; place-items:center; width:38px; height:38px; flex:none; border-radius:11px; color:#93eadb; background:#1a675b35; }
.dz-checkout-flow-method-copy { display:grid; gap:5px; flex:1; min-width:0; }
.dz-checkout-flow-method-copy strong { font-size:12px; color:#eef7ff; }
.dz-checkout-flow-method-copy small { color:#9cb0c0; font-size:11px; line-height:1.65; }
.dz-checkout-flow-method-tag { flex:none; color:#8ee3d4; font-size:10px; font-weight:800; }
.dz-checkout-flow-method.disabled .dz-checkout-flow-method-tag { color:#9aa6b1; }
.dz-checkout-flow-submit { display:flex; align-items:center; justify-content:center; gap:10px; min-height:54px; padding:13px 20px; border:1px solid #72e3d0; border-radius:13px; color:#071a1b; background:linear-gradient(110deg,#64e2ca,#b1f2d7); box-shadow:0 9px 30px #4bd7c522; font-size:14px; font-weight:900; cursor:pointer; transition:transform .18s,box-shadow .18s,opacity .18s; }
.dz-checkout-flow-submit:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 13px 34px #4bd7c544; }
.dz-checkout-flow-submit:disabled { opacity:.4; cursor:not-allowed; box-shadow:none; }
.dz-checkout-flow-disclaimer { margin:-8px 0 0; text-align:center; }
.dz-checkout-flow-error { margin:15px 0 0; color:#ffb1b8; font-size:12px; line-height:1.8; }
.dz-checkout-flow-error-box { padding:13px 15px; border:1px solid #9a4d59; border-radius:11px; color:#ffc0c7; background:#62263033; font-size:12px; line-height:1.8; }
.dz-checkout-flow-summary { position:sticky; top:110px; }
.dz-checkout-flow-summary-head { display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:12px; }
.dz-checkout-flow-summary-head span { color:#9eb1c1; font-size:11px; }
.dz-checkout-flow-item { display:flex; align-items:center; gap:11px; padding:13px 0; border-bottom:1px solid #293f4e; }
.dz-checkout-flow-thumb { display:grid; place-items:center; width:64px; height:64px; flex:none; border:1px solid #324d5c; border-radius:11px; background:#0c1722; overflow:hidden; }
.dz-checkout-flow-thumb img { width:100%; height:100%; object-fit:contain; }
.dz-checkout-flow-item-copy { display:grid; gap:5px; flex:1; min-width:0; }
.dz-checkout-flow-item-copy a { color:#eff8ff; }
.dz-checkout-flow-item-copy strong { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12px; }
.dz-checkout-flow-item-copy small { color:#9cb0c0; font-size:10px; }
.dz-checkout-flow-item-copy small.unavailable { color:#ffb3bd; }
.dz-checkout-flow-item b { flex:none; color:#d8f6ed; font-size:11px; white-space:nowrap; }
.dz-checkout-flow-totals { display:grid; gap:14px; padding-top:19px; }
.dz-checkout-flow-totals > div { display:flex; justify-content:space-between; align-items:flex-start; gap:15px; color:#a9bdca; font-size:12px; }
.dz-checkout-flow-totals strong { color:#e9f7f5; text-align:end; font-size:12px; }
.dz-checkout-flow-totals .grand { padding-top:15px; border-top:1px solid #365260; color:#f3f8ff; font-weight:850; }
.dz-checkout-flow-totals .grand strong { color:#9feada; max-width:55%; }
.dz-checkout-flow-stock { display:flex; align-items:flex-start; gap:9px; margin-top:19px; padding:12px; border:1px solid #376a65; border-radius:11px; color:#9ed8cf; background:#15443e26; font-size:10px; line-height:1.7; }
.dz-checkout-flow-stock svg { flex:none; }
.dz-checkout-flow-edit { display:inline-flex; align-items:center; gap:8px; margin-top:17px; color:#8ee8d7; font-size:12px; font-weight:800; }
.dz-checkout-flow-notice { display:flex; align-items:flex-start; gap:14px; max-width:760px; color:#9cebdd; }
.dz-checkout-flow-notice > svg { flex:none; }
.dz-checkout-flow-notice strong { color:#f1f8ff; font-size:14px; }
.dz-checkout-flow-notice p { margin:6px 0 0; color:#a9bfcc; font-size:12px; line-height:1.8; }
.dz-checkout-flow-link { display:inline-flex; margin-top:12px; padding:8px 12px; border:1px solid #4b8e8b; border-radius:9px; color:#9aeadb; background:#163d3b; font-size:12px; font-weight:800; }
.dz-checkout-flow-link:disabled { opacity:.5; cursor:not-allowed; }
@media (max-width:900px) { .dz-checkout-flow-layout { grid-template-columns:1fr; }.dz-checkout-flow-summary { position:static; }.dz-checkout-flow-summary { order:-1; } }
@media (max-width:560px) { .dz-checkout-flow-hero { flex-direction:column; }.dz-checkout-flow-fields { grid-template-columns:1fr; }.dz-checkout-flow-fields .wide { grid-column:auto; }.dz-checkout-flow-method { align-items:flex-start; flex-wrap:wrap; }.dz-checkout-flow-method-tag { margin-inline-start:auto; }.dz-checkout-flow-submit { width:100%; }.dz-checkout-flow-item { flex-wrap:wrap; }.dz-checkout-flow-item b { margin-inline-start:auto; } }
</style>
