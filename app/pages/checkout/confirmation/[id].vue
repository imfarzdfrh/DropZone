<script setup lang="ts">
import { formatToman } from '~/utils/commerce'

interface SandboxOrderLine {
  sku: string
  title: string
  quantity: number
  unit_price_toman: string
  line_total_toman: string
}
interface SandboxShippingAddress {
  recipient_name: string
  phone: string
  province: string
  city: string
  address: string
  postal_code: string | null
  delivery_note: string | null
}
interface SandboxShippingQuote {
  id: string
  version: number
  carrier_name: string
  source_reference: string
  fee_toman: string
  status: string
  expired: boolean
  expires_at: string
}
interface SandboxOrder {
  id: string
  order_number: string
  status: string
  subtotal_toman: string
  shipping_toman: string
  discount_toman: string
  total_toman: string
  shipping_address: SandboxShippingAddress | null
  shipping_quote_pending: boolean
  shipping_quote: SandboxShippingQuote | null
  stock_hold_expires_at: string | null
  stock_hold_valid: boolean
  created_at: string
  updated_at: string
  items: SandboxOrderLine[]
  payment: { provider: string; status: string; verified: boolean } | null
  payment_verified: false
  sandbox: true
}

const route = useRoute()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const L = (en: string, persian: string) => fa.value ? persian : en
const api = useCommerceApi()
const account = useAccount()
const order = ref<SandboxOrder | null>(null)
const loading = ref(true)
const cancelling = ref(false)
const accepting = ref(false)
const errorMessage = ref('')
const id = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const money = (amount: string) => formatToman(amount, fa.value ? 'fa' : 'en')
const pending = computed(() => order.value?.status === 'pending_payment')
const cancelled = computed(() => order.value?.status === 'cancelled')
const simulatedPaid = computed(() =>
  order.value?.status === 'paid' && order.value.payment?.provider === 'sandbox_simulated',
)
const statusText = computed(() => {
  if (cancelled.value) return L('Sandbox order cancelled', 'سفارش آزمایشی لغو شد')
  if (simulatedPaid.value) return L('Simulated payment only', 'پرداخت فقط شبیه‌سازی شده')
  return order.value?.shipping_quote?.status === 'accepted'
    ? L('Shipping accepted; real payment is still disabled', 'هزینه ارسال تأیید شد؛ پرداخت واقعی همچنان غیرفعال است')
    : L('Waiting for shipping quote and payment', 'در انتظار محاسبه ارسال و پرداخت')
})

async function loadOrder() {
  errorMessage.value = ''
  if (!api.enabled || !account.isReal || !account.user.value || !id.value) {
    order.value = null
    errorMessage.value = L('This confirmation is available only in the local sandbox session.', 'این صفحه فقط در نشست آزمایشی محلی در دسترس است.')
    loading.value = false
    return
  }
  loading.value = true
  try {
    const result = await api.fetch<{ data: SandboxOrder }>(
      api.endpoint('/api/v1/sandbox/orders/' + encodeURIComponent(id.value)),
    )
    order.value = result.data
  } catch (error: unknown) {
    const detail = error as { data?: { statusCode?: number; statusMessage?: string } }
    errorMessage.value = detail.data?.statusCode === 404
      ? L('This sandbox order was not found for your account.', 'این سفارش آزمایشی برای حساب شما پیدا نشد.')
      : detail.data?.statusMessage || L('Could not load the order confirmation.', 'دریافت تأییدیه سفارش انجام نشد.')
  } finally {
    loading.value = false
  }
}

async function cancelOrder() {
  if (!order.value || !pending.value || cancelling.value) return
  cancelling.value = true
  errorMessage.value = ''
  try {
    await api.fetch(api.endpoint('/api/v1/sandbox/orders/' + encodeURIComponent(order.value.id) + '/settle'), {
      method: 'POST',
      body: { outcome: 'cancel' },
    })
    await loadOrder()
  } catch (error: unknown) {
    const detail = error as { data?: { statusMessage?: string } }
    errorMessage.value = detail.data?.statusMessage || L('The sandbox reservation could not be cancelled.', 'لغو رزرو آزمایشی انجام نشد.')
  } finally {
    cancelling.value = false
  }
}

async function acceptQuote() {
  const quote = order.value?.shipping_quote
  if (!quote || !order.value || !pending.value || accepting.value ||
    quote.status !== 'offered' || quote.expired || !order.value.stock_hold_valid) return
  if (!window.confirm(L(
    'Accept the exact test shipping fee? This is not a real payment.',
    'مبلغ دقیق ارسال آزمایشی را تأیید می‌کنی؟ هیچ پرداخت واقعی انجام نمی‌شود.',
  ))) return
  accepting.value = true
  errorMessage.value = ''
  try {
    await api.fetch(api.endpoint('/api/v1/sandbox/orders/' +
      encodeURIComponent(order.value.id) + '/shipping-quote/accept'), {
      method: 'POST',
      body: {
        quote_id: quote.id,
        expected_fee_toman: quote.fee_toman,
      },
    })
    await loadOrder()
  } catch (err: unknown) {
    const detail = err as { data?: { statusMessage?: string } }
    errorMessage.value = detail.data?.statusMessage ||
      L('Shipping offer changed or expired. Refresh your order before retrying.',
        'استعلام ارسال تغییر کرده یا منقضی شده؛ سفارش را دوباره بارگذاری کن.')
  } finally { accepting.value = false }
}

let stopReadyWatch: (() => void) | undefined
onMounted(() => {
  stopReadyWatch = watch(
    [account.initialized, account.loading, () => account.user.value?.id],
    ([initialized, accountLoading]) => {
      if (initialized && !accountLoading) {
        stopReadyWatch?.()
        void loadOrder()
      }
    },
    { immediate: true },
  )
})
onBeforeUnmount(() => stopReadyWatch?.())

useSeoMeta({
  title: () => L('Sandbox order confirmation | DropZone', 'تأیید سفارش آزمایشی | دراپ‌زون'),
  robots: 'noindex,nofollow',
})
</script>

<template>
  <div class="storefront dz-store dz-sandbox-confirmation" :dir="fa ? 'rtl' : 'ltr'">
    <SiteHeader />
    <main class="dz-sandbox-confirmation-shell">
      <nav class="dz-sandbox-confirmation-breadcrumb">
        <NuxtLink to="/cart">{{ L('Cart', 'سبد خرید') }}</NuxtLink>
        <span>/</span>
        <NuxtLink to="/checkout">{{ L('Checkout', 'تسویه‌حساب') }}</NuxtLink>
        <span>/</span>
        <span aria-current="page">{{ L('Confirmation', 'تأیید سفارش') }}</span>
      </nav>

      <section v-if="loading" class="dz-sandbox-confirmation-state" role="status">
        <StoreIcon name="package" :size="28" />
        <h1>{{ L('Loading order confirmation', 'در حال دریافت تأییدیه سفارش') }}</h1>
      </section>

      <section v-else-if="errorMessage && !order" class="dz-sandbox-confirmation-state" role="alert">
        <StoreIcon name="shield" :size="30" />
        <h1>{{ L('Order confirmation unavailable', 'تأییدیه سفارش در دسترس نیست') }}</h1>
        <p>{{ errorMessage }}</p>
        <Button class="dz-sandbox-confirmation-primary" to="/shop" variant="primary" size="sm">{{ L('Back to shop', 'بازگشت به فروشگاه') }}</Button>
      </section>

      <template v-else-if="order">
        <header class="dz-sandbox-confirmation-hero" :class="{ cancelled, paid: simulatedPaid }">
          <span class="dz-sandbox-confirmation-icon">
            <StoreIcon :name="cancelled ? 'close' : 'package'" :size="31" />
          </span>
          <span class="dz-sandbox-confirmation-kicker">{{ L('DROPZONE / SANDBOX ORDER', 'دراپ‌زون / سفارش آزمایشی') }}</span>
          <h1>{{ statusText }}</h1>
          <p>{{ cancelled
            ? L('The test reservation was released. No payment was taken.', 'رزرو آزمایشی آزاد شد و هیچ پرداختی انجام نشد.')
            : simulatedPaid
              ? L('This is a simulated result only. No bank transaction was verified.', 'این نتیجه فقط شبیه‌سازی شده است و هیچ تراکنش بانکی تأیید نشده.')
              : L('Your test order was created. It is not a real purchase and is not ready for payment or shipment.', 'سفارش آزمایشی شما ثبت شد. این خرید واقعی نیست و هنوز آماده پرداخت یا ارسال نیست.') }}</p>
          <div class="dz-sandbox-confirmation-number">
            <small>{{ L('Order number', 'شماره سفارش') }}</small>
            <strong dir="ltr">#{{ order.order_number }}</strong>
          </div>
          <span class="dz-sandbox-confirmation-badge"><StoreIcon name="package" :size="14" /> {{ L('TEST ONLY · NO REAL PAYMENT', 'فقط آزمایشی · بدون پرداخت واقعی') }}</span>
        </header>

        <div class="dz-sandbox-confirmation-layout">
          <section class="dz-sandbox-confirmation-card">
            <h2>{{ L('Order items', 'محصولات سفارش') }}</h2>
            <article v-for="line in order.items" :key="line.sku" class="dz-sandbox-confirmation-item">
              <div><strong>{{ line.title }}</strong><small>{{ line.sku }} · {{ L('Quantity', 'تعداد') }} {{ line.quantity }}</small></div>
              <b dir="ltr">{{ money(line.line_total_toman) }} {{ L('toman', 'تومان') }}</b>
            </article>
            <div class="dz-sandbox-confirmation-total">
              <span>{{ L('Products subtotal', 'جمع محصولات') }}</span>
              <strong dir="ltr">{{ money(order.subtotal_toman) }} {{ L('toman', 'تومان') }}</strong>
            </div>
            <div class="dz-sandbox-confirmation-total">
              <span>{{ L('Shipping cost', 'هزینه ارسال') }}</span>
              <strong v-if="order.shipping_address && order.shipping_quote">
                {{ money(order.shipping_quote.fee_toman) }} {{ L('toman', 'تومان') }}
                ({{ order.shipping_quote.status === 'accepted' ? L('Accepted', 'تأییدشده') :
                  order.shipping_quote.expired ? L('Expired', 'منقضی‌شده') : L('Offer pending approval', 'منتظر تأیید') }})
              </strong>
              <strong v-else>{{ order.shipping_quote_pending ? L('Awaiting carrier quote', 'در انتظار استعلام') : L('Not required', 'نیازی نیست') }}</strong>
            </div>
            <div v-if="order.shipping_quote?.status === 'accepted'" class="dz-sandbox-confirmation-total">
              <span>{{ L('Test total incl. shipping', 'مجموع آزمایشی با ارسال') }}</span>
              <strong dir="ltr">{{ money(order.total_toman) }} {{ L('toman', 'تومان') }}</strong>
            </div>
            <p v-if="order.shipping_quote" class="dz-sandbox-confirmation-note">
              {{ L('Carrier / quote reference', 'شرکت / مرجع استعلام') }}:
              {{ order.shipping_quote.carrier_name }} — {{ order.shipping_quote.source_reference }}
            </p>
            <p v-if="order.stock_hold_expires_at && pending" class="dz-sandbox-confirmation-note">
              {{ L('Test stock hold expires', 'انقضای رزرو آزمایشی') }}:
              {{ new Date(order.stock_hold_expires_at).toLocaleString(fa ? 'fa-IR' : 'en-US') }}
            </p>
            <p class="dz-sandbox-confirmation-note">{{ order.shipping_quote_pending
              ? L('The final payable amount is not confirmed yet. A test quote must be accepted before simulated settlement.', 'مبلغ نهایی هنوز تأیید نشده است. پذیرش استعلام برای تسویه شبیه‌سازی‌شده لازم است.')
              : L('This remains a sandbox-only amount; there is no verified bank payment.', 'این مبلغ صرفاً آزمایشی است و هیچ پرداخت بانکی تأیید نشده.') }}</p>
          </section>

          <aside class="dz-sandbox-confirmation-card">
            <h2>{{ L('Delivery details', 'اطلاعات تحویل') }}</h2>
            <template v-if="order.shipping_address">
              <dl class="dz-sandbox-confirmation-address">
                <div><dt>{{ L('Recipient', 'گیرنده') }}</dt><dd>{{ order.shipping_address.recipient_name }}</dd></div>
                <div><dt>{{ L('Phone', 'موبایل') }}</dt><dd dir="ltr">{{ order.shipping_address.phone }}</dd></div>
                <div><dt>{{ L('Province / city', 'استان / شهر') }}</dt><dd>{{ order.shipping_address.province }} · {{ order.shipping_address.city }}</dd></div>
                <div><dt>{{ L('Address', 'نشانی') }}</dt><dd>{{ order.shipping_address.address }}</dd></div>
                <div v-if="order.shipping_address.postal_code"><dt>{{ L('Postal code', 'کد پستی') }}</dt><dd dir="ltr">{{ order.shipping_address.postal_code }}</dd></div>
                <div v-if="order.shipping_address.delivery_note"><dt>{{ L('Delivery note', 'توضیحات') }}</dt><dd>{{ order.shipping_address.delivery_note }}</dd></div>
              </dl>
            </template>
            <p v-else class="dz-sandbox-confirmation-note">{{ L('No delivery address is needed for this digital-only order.', 'برای این سفارش دیجیتال نیازی به نشانی ارسال نیست.') }}</p>
            <div class="dz-sandbox-confirmation-payment">
              <StoreIcon name="card" :size="20" />
              <div><strong>{{ L('Payment not connected', 'درگاه پرداخت متصل نیست') }}</strong><p>{{ L('No card data was collected. Payment status is not verified.', 'اطلاعات کارت دریافت نشده و وضعیت پرداخت تأیید بانکی ندارد.') }}</p></div>
            </div>
          </aside>
        </div>

        <div v-if="errorMessage" class="dz-sandbox-confirmation-error" role="alert">{{ errorMessage }}</div>
        <footer class="dz-sandbox-confirmation-actions">
          <Button
            v-if="pending && order.shipping_quote?.status === 'offered' &&
            !order.shipping_quote.expired && order.stock_hold_valid"
            class="dz-sandbox-confirmation-primary" type="button"
            :disabled="accepting || cancelling" @click="acceptQuote" variant="primary" size="sm">
            {{ accepting ? L('Accepting test quote…', 'در حال تأیید استعلام…') :
              L('Accept exact test shipping quote', 'تأیید مبلغ ارسال آزمایشی') }}
          </Button>
          <Button
            v-if="pending" class="dz-sandbox-confirmation-secondary" type="button"
            :disabled="accepting || cancelling || loading" @click="loadOrder" variant="secondary" size="sm">
            {{ L('Refresh shipping quote', 'تازه‌سازی استعلام ارسال') }}
          </Button>
          <Button v-if="pending" class="dz-sandbox-confirmation-cancel" type="button" :disabled="cancelling" @click="cancelOrder" variant="danger" size="sm">
            <StoreIcon :name="cancelling ? 'package' : 'close'" :size="18" />
            {{ cancelling ? L('Cancelling reservation…', 'در حال لغو رزرو…') : L('Cancel test order and release stock', 'لغو سفارش آزمایشی و آزادسازی موجودی') }}
          </Button>
          <Button class="dz-sandbox-confirmation-primary" to="/shop" variant="primary" size="sm">{{ L('Continue shopping', 'ادامه خرید') }}</Button>
          <Button class="dz-sandbox-confirmation-secondary" to="/account/orders" variant="secondary" size="sm">{{ L('View order history', 'مشاهده تاریخچه سفارش‌ها') }}</Button>
        </footer>
      </template>
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
.dz-sandbox-confirmation { min-height:100vh; background:var(--color-background); color:var(--color-foreground); }
.dz-sandbox-confirmation-shell { max-width:1260px; margin:auto; padding:30px clamp(16px,3.2vw,44px) 100px; }
.dz-sandbox-confirmation-breadcrumb { display:flex; flex-wrap:wrap; align-items:center; gap:10px; color:var(--color-info-shade-90); font-size:12px; margin-bottom:28px; }
.dz-sandbox-confirmation-breadcrumb a:hover { color:var(--color-info-tint-50); }
.dz-sandbox-confirmation-hero { position:relative; display:grid; justify-items:center; text-align:center; overflow:hidden; padding:clamp(25px,4vw,48px); border:1px solid var(--dz-panel-border); border-radius:22px; background:radial-gradient(circle at 50% 0%,color-mix(in srgb, var(--color-success-shade-75) 20%, transparent),transparent 55%),linear-gradient(135deg,var(--color-raised),var(--color-primary-foreground) 65%,var(--color-surface));
  box-shadow: var(--dz-panel-shadow);
}
.dz-sandbox-confirmation-hero.cancelled { border-color:var(--color-danger-shade-45); background:radial-gradient(circle at 50% 0%,color-mix(in srgb, var(--color-danger-shade-60) 20%, transparent),transparent 55%),linear-gradient(135deg,var(--color-surface),var(--color-surface)); }
.dz-sandbox-confirmation-hero.paid { border-color:var(--color-info-shade-60); }
.dz-sandbox-confirmation-icon { display:grid; place-items:center; width:68px; height:68px; margin-bottom:17px; border:1px solid var(--color-info-shade-90); border-radius:22px; color:var(--color-info-tint-75); background:color-mix(in srgb, var(--color-info-shade-45) 20%, transparent); }
.dz-sandbox-confirmation-kicker { color:var(--color-info-tint-50); font-size:10px; font-weight:900; letter-spacing:.1em; }
.dz-sandbox-confirmation-hero h1 { margin:12px 0; font-size:clamp(23px,3.4vw,38px); font-weight:900; line-height:1.3; }
.dz-sandbox-confirmation-hero p { max-width:760px; margin:0; color:var(--color-muted); font-size:13px; line-height:1.9; }
.dz-sandbox-confirmation-number { display:grid; gap:5px; margin:22px 0 15px; padding:12px 22px; border:1px solid var(--color-info-shade-45); border-radius:12px; background:color-mix(in srgb, var(--color-primary-foreground) 66.67%, transparent); }
.dz-sandbox-confirmation-number small { color:var(--color-muted); font-size:10px; }
.dz-sandbox-confirmation-number strong { color:var(--color-success-tint-75); font-size:23px; letter-spacing:.06em; }
.dz-sandbox-confirmation-badge { display:inline-flex; align-items:center; gap:7px; padding:8px 12px; border:1px solid var(--color-info-shade-75); border-radius:999px; color:var(--color-success-tint-75); background:color-mix(in srgb, var(--color-success-shade-45) 20%, transparent); font-size:10px; font-weight:850; }
.dz-sandbox-confirmation-layout { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(300px,.8fr); gap:18px; margin-top:20px; align-items:start; }
.dz-sandbox-confirmation-card { min-width:0; padding:clamp(17px,2.5vw,26px); border:1px solid var(--dz-panel-border); border-radius:17px; background:var(--dz-panel-background);
  box-shadow: var(--dz-panel-shadow);
}
.dz-sandbox-confirmation-card h2 { margin:0 0 17px; font-size:18px; font-weight:850; }
.dz-sandbox-confirmation-item { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:13px 0; border-bottom:1px solid var(--color-info-shade-30); }
.dz-sandbox-confirmation-item div { display:grid; gap:6px; min-width:0; }
.dz-sandbox-confirmation-item strong { color:var(--color-foreground); font-size:12px; }
.dz-sandbox-confirmation-item small { color:var(--color-info); font-size:10px; }
.dz-sandbox-confirmation-item b { color:var(--color-info-tint-75); font-size:11px; white-space:nowrap; }
.dz-sandbox-confirmation-total { display:flex; justify-content:space-between; gap:14px; margin-top:16px; color:var(--color-muted); font-size:12px; }
.dz-sandbox-confirmation-total strong { color:var(--color-foreground); text-align:end; }
.dz-sandbox-confirmation-note { margin:17px 0 0; padding:13px; border:1px solid var(--color-info-shade-60); border-radius:11px; color:var(--color-muted); background:color-mix(in srgb, var(--color-info-shade-15) 15.69%, transparent); font-size:11px; line-height:1.8; }
.dz-sandbox-confirmation-address { display:grid; gap:13px; margin:0; }
.dz-sandbox-confirmation-address div { display:grid; gap:5px; padding-bottom:10px; border-bottom:1px solid var(--color-border); }
.dz-sandbox-confirmation-address dt { color:var(--color-info-shade-90); font-size:10px; }
.dz-sandbox-confirmation-address dd { margin:0; color:var(--color-foreground); font-size:12px; line-height:1.8; overflow-wrap:anywhere; }
.dz-sandbox-confirmation-payment { display:flex; align-items:flex-start; gap:10px; margin-top:18px; padding:13px; border:1px solid var(--color-primary-shade-45); border-radius:11px; color:var(--color-primary-tint-50); background:color-mix(in srgb, var(--color-primary-shade-30) 14.12%, transparent); }
.dz-sandbox-confirmation-payment svg { flex:none; }
.dz-sandbox-confirmation-payment strong { font-size:11px; }
.dz-sandbox-confirmation-payment p { margin:5px 0 0; color:var(--color-primary-tint-25); font-size:10px; line-height:1.7; }
.dz-sandbox-confirmation-actions { display:flex; flex-wrap:wrap; gap:12px; margin-top:20px; }
.dz-sandbox-confirmation-error { margin-top:16px; padding:12px; border:1px solid var(--color-danger-shade-60); border-radius:10px; color:var(--color-danger-tint-50); background:color-mix(in srgb, var(--color-danger-shade-30) 20%, transparent); font-size:12px; }
.dz-sandbox-confirmation-state { display:grid; justify-items:center; gap:14px; max-width:680px; margin:60px auto; padding:34px; border:1px solid var(--color-info-shade-30); border-radius:18px; background:var(--color-surface); text-align:center; }
.dz-sandbox-confirmation-state > svg { color:var(--color-info-tint-50); }
.dz-sandbox-confirmation-state h1 { margin:0; font-size:22px; }
.dz-sandbox-confirmation-state p { margin:0; color:var(--color-muted); font-size:13px; line-height:1.8; }
@media (max-width:850px) { .dz-sandbox-confirmation-layout { grid-template-columns:1fr; } }
@media (max-width:560px) { .dz-sandbox-confirmation-actions > * { width:100%; }.dz-sandbox-confirmation-item { align-items:flex-start; flex-direction:column; }.dz-sandbox-confirmation-item b { align-self:flex-end; } }
</style>
