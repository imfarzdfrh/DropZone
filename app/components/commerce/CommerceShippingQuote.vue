<script setup lang="ts">
import { formatToman } from '~/utils/commerce'

interface CarrierQuote {
  id: string
  carrier_name: string
  service_name: string
  source_reference: string
  fee_toman: string
  version: number
  status: 'offered' | 'accepted'
  expired: boolean
  expires_at: string
}
interface ShippingRequest {
  id: string
  province: string
  city: string
  subtotal_toman: string
  valid: boolean
  invalid_reason: string
  quote: CarrierQuote | null
  quote_accepted: boolean
  payment_enabled: false
}
const api = useCommerceApi()
const account = useAccount()
const cart = useCommerceCart()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const L = (en: string, persian: string) => fa.value ? persian : en
const realCustomer = computed(() => account.isReal && !!account.user.value)
const hasPhysical = computed(() =>
  cart.cart.value?.data.items.some(item => item.kind === 'physical') || false)
const province = ref('')
const city = ref('')
const request = ref<ShippingRequest | null>(null)
const busy = ref(false)
const message = ref('')
const error = ref('')
let generation = 0
let requestKey = ''
let requestDestination = ''
const destination = computed(() => JSON.stringify([province.value.trim(), city.value.trim()]))
const matchesDestination = computed(() => !!request.value &&
  request.value.province === province.value.trim() && request.value.city === city.value.trim())

const cartRevision = computed(() => JSON.stringify({
  customer: account.user.value?.id || null,
  items: cart.cart.value?.data.items.map(i =>
    [i.variant_id, i.quantity, i.unit_price_toman, i.is_available]) || [],
}))
watch(cartRevision, () => {
  generation++
  request.value = null
  requestKey = ''
  requestDestination = ''
  busy.value = false
  error.value = ''
  message.value = ''
  province.value = ''
  city.value = ''
  if (import.meta.client && realCustomer.value && hasPhysical.value) void refresh()
})
onMounted(() => { if (realCustomer.value && hasPhysical.value) void refresh() })
onBeforeUnmount(() => { generation++ })

async function refresh() {
  const active = ++generation
  error.value = ''
  busy.value = true
  try {
    const response = await api.fetch<{data: ShippingRequest | null}>(
      api.endpoint('/api/v1/customer/shipping/current'))
    if (active === generation) {
      request.value = response.data
      if (response.data) {
        province.value = response.data.province
        city.value = response.data.city
      }
    }
  } catch {
    if (active === generation) {
      request.value = null
      error.value = L('Shipping quote service is unavailable.', 'سرویس استعلام ارسال در دسترس نیست.')
    }
  } finally { if (active === generation) busy.value = false }
}
async function createRequest() {
  if (busy.value || !realCustomer.value || !hasPhysical.value ||
      province.value.trim().length < 2 || city.value.trim().length < 2) return
  busy.value = true
  error.value = ''
  message.value = ''
  const active = ++generation
  if (!requestKey || requestDestination !== destination.value) {
    requestKey = crypto.randomUUID().replaceAll('-', '')
    requestDestination = destination.value
  }
  try {
    await api.fetch(api.endpoint('/api/v1/customer/shipping/requests'), {
      method: 'POST',
      body: { request_key: requestKey, province: province.value.trim(), city: city.value.trim() },
    })
    if (active !== generation) return
    requestKey = ''
    requestDestination = ''
    request.value = null
    message.value = L('Request submitted for manual review. No order was placed.',
      'درخواست برای استعلام دستی ثبت شد؛ هیچ سفارشی ایجاد نشده.')
    busy.value = false
    await refresh()
  } catch (err: unknown) {
    if (active !== generation) return
    const e = err as { data?: { statusMessage?: string } }
    error.value = e.data?.statusMessage ||
      L('The request could not be saved. Check seller approvals and cart stock.',
        'درخواست ثبت نشد. تأیید محصولات و موجودی سبد رو بررسی کن.')
    busy.value = false
  }
}
async function accept() {
  const quote = request.value?.quote
  if (!matchesDestination.value || !request.value?.valid || !quote || quote.expired ||
      quote.status !== 'offered' || busy.value) return
  if (!window.confirm(L('Accept this exact indicative shipping fee? No payment is made.',
    'این مبلغ دقیق ارسال را برای بررسی تأیید می‌کنی؟ هیچ پرداختی انجام نمی‌شود.'))) return
  busy.value = true
  error.value = ''
  message.value = ''
  const active = ++generation
  try {
    await api.fetch(api.endpoint('/api/v1/customer/shipping/requests/' + request.value.id + '/accept'), {
      method: 'POST',
      body: { quote_id: quote.id, expected_fee_toman: quote.fee_toman },
    })
    if (active !== generation) return
    message.value = L('Shipping offer accepted for review, not a purchase.',
      'پیشنهاد ارسال برای بازبینی تأیید شد؛ خریدی ثبت نشده.')
    busy.value = false
    await refresh()
  } catch (err: unknown) {
    if (active !== generation) return
    const e = err as { data?: { statusMessage?: string } }
    error.value = e.data?.statusMessage ||
      L('The quote changed or expired. Refresh and review.', 'پیشنهاد تغییر کرده یا منقضی شده؛ دوباره بررسی کن.')
    busy.value = false
  }
}
const money = (amount: string) => formatToman(amount, fa.value ? 'fa' : 'en')
</script>

<template>
  <section v-if="hasPhysical" class="dz-shipping-review" :dir="fa ? 'rtl' : 'ltr'" aria-label="استعلام هزینه ارسال">
    <div class="dz-shipping-top">
      <div>
        <span class="dz-shipping-tag">{{ L('MANUAL CARRIER QUOTE', 'استعلام دستی شرکت حمل') }}</span>
        <h3>{{ L('Check a delivery price', 'بررسی هزینه ارسال') }}</h3>
      </div>
      <button v-if="realCustomer" type="button" class="dz-shipping-button secondary" :disabled="busy" @click="refresh">
        {{ L('Refresh', 'تازه‌سازی') }}
      </button>
    </div>
    <p class="dz-shipping-muted">{{ L(
      'Request a manual quote for your province and city. A store administrator must verify an external carrier price. This is not a delivery guarantee or checkout.',
      'استان و شهر رو وارد کن تا مدیر فروشگاه هزینه حمل را از یک منبع بیرونی استعلام کند. این کار ضمانت ارسال یا ثبت سفارش نیست.'
    ) }}</p>
    <p v-if="!realCustomer" class="dz-shipping-note">
      {{ L('Sign in to request shipping.', 'برای درخواست استعلام، وارد حساب شو.') }}
      <NuxtLink to="/login?redirect=%2Fcheckout">{{ L('Sign in', 'ورود') }}</NuxtLink>
    </p>
    <template v-else>
      <form class="dz-shipping-fields" @submit.prevent="createRequest">
        <label>{{ L('Province', 'استان') }}
          <input
            v-model.trim="province" autocomplete="address-level1" maxlength="80" required
            :disabled="busy" :placeholder="L('Province', 'مثلاً تهران')">
        </label>
        <label>{{ L('City', 'شهر') }}
          <input
            v-model.trim="city" autocomplete="address-level2" maxlength="80" required
            :disabled="busy" :placeholder="L('City', 'مثلاً تهران')">
        </label>
        <button
          class="dz-shipping-button primary" type="submit"
          :disabled="busy || province.trim().length < 2 || city.trim().length < 2">
          {{ busy ? L('Checking…', 'در حال بررسی…') :
            L('Request manual quote', 'درخواست استعلام ارسال') }}
        </button>
      </form>
      <p v-if="error" role="alert" class="dz-shipping-error">{{ error }}</p>
      <p v-if="message" role="status" class="dz-shipping-success">{{ message }}</p>
      <div v-if="request" class="dz-shipping-status">
        <p>{{ L('Quote destination', 'مقصد استعلام') }}: <strong>{{ request.province }} / {{ request.city }}</strong></p>
        <p v-if="!matchesDestination" class="dz-shipping-error">{{ L('Destination changed. Request a new quote for this destination.', 'مقصد تغییر کرده؛ برای مقصد جدید استعلام بگیر.') }}</p>
        <p v-else-if="!request.valid" class="dz-shipping-error">
          {{ L('Your cart or product approvals changed. Send a new quote request.',
            'سبد یا تأیید محصول تغییر کرده؛ برای این سبد درخواست جدید بفرست.') }}
        </p>
        <p v-else-if="!request.quote">{{ L('Awaiting verified carrier estimate from admin.',
          'در انتظار استعلام هزینه از سوی مدیر فروشگاه.') }}</p>
        <template v-else>
          <p><strong>{{ request.quote.carrier_name }}</strong> — {{ request.quote.service_name }}</p>
          <p>{{ L('Shipping amount', 'هزینه ارسال') }}:
            <strong>{{ money(request.quote.fee_toman) }} {{ L('toman', 'تومان') }}</strong>
          </p>
          <p>{{ L('Reference', 'مرجع استعلام') }}: {{ request.quote.source_reference }}</p>
          <p>{{ L('Expires', 'اعتبار تا') }}:
            {{ new Date(request.quote.expires_at).toLocaleString(fa ? 'fa-IR' : 'en-US') }}
          </p>
          <p v-if="request.quote.expired" class="dz-shipping-error">
            {{ L('Quote expired. Ask for a new quote.', 'اعتبار استعلام تمام شده؛ استعلام جدید لازم است.') }}
          </p>
          <p v-else-if="request.quote_accepted" class="dz-shipping-success">
            {{ L('You accepted this amount for review; payment remains disabled.',
              'این مبلغ رو برای بررسی تأیید کردی؛ پرداخت همچنان غیرفعال است.') }}
          </p>
          <button
            v-else-if="request.valid && request.quote.status === 'offered'"
            type="button" class="dz-shipping-button primary" :disabled="busy" @click="accept">
            {{ L('Accept indicative fee', 'تأیید مبلغ استعلامی') }}
          </button>
        </template>
      </div>
    </template>
  </section>
</template>

<style scoped>
.dz-shipping-review{display:grid;gap:15px;background:linear-gradient(130deg,#102a32,#132436);border:1px solid #456d77;border-radius:18px;padding:clamp(18px,2.8vw,28px);color:#eaf5f7}
.dz-shipping-top{display:flex;align-items:start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.dz-shipping-top h3{font-size:19px;font-weight:800;margin:7px 0}
.dz-shipping-tag{font-size:11px;color:#93e2d8;letter-spacing:.05em;font-weight:800}
.dz-shipping-muted{color:#aecbd0;font-size:12px;line-height:1.9;margin:0}
.dz-shipping-fields{display:flex;gap:12px;align-items:end;flex-wrap:wrap}
.dz-shipping-fields label{display:grid;gap:8px;flex:1 1 150px;color:#d4e5e9;font-size:12px}
.dz-shipping-fields input{min-width:0;width:100%;border:1px solid #507283;border-radius:10px;background:#101b2a;padding:12px;color:#f0fbfc}
.dz-shipping-fields input:focus{outline:2px solid #86dece;outline-offset:1px}
.dz-shipping-button{border-radius:11px;min-height:45px;padding:10px 15px;font-size:12px;font-weight:800;cursor:pointer}
.dz-shipping-button.primary{background:#9be9d7;color:#10272c;border:0}
.dz-shipping-button.secondary{background:transparent;color:#b8ecdf;border:1px solid #6ca79a}
.dz-shipping-button:disabled{opacity:.45;cursor:not-allowed}
.dz-shipping-status{border:1px solid #466b77;border-radius:12px;background:#12232e;padding:16px;display:grid;gap:8px;font-size:13px}
.dz-shipping-status p{margin:0;line-height:1.8}
.dz-shipping-error{color:#ffc2ab;font-size:12px;line-height:1.8}
.dz-shipping-success{color:#a1edc8;font-size:12px;line-height:1.8}
.dz-shipping-note{font-size:12px;color:#d8e7eb}
.dz-shipping-note a{color:#99ebd9;text-decoration:underline}
@media(max-width:640px){.dz-shipping-fields>*{flex:1 1 100%}}
</style>
