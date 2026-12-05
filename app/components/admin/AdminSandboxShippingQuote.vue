<script setup lang="ts">
const props = defineProps<{ orderId: string }>()
const api = useCommerceApi()
interface Quote {
  id: string
  carrier_name: string
  source_reference: string
  fee_toman: string
  version: number
  status: string
  expired: boolean
  expires_at: string
}
interface QuoteStatus {
  order_id: string
  status: string
  province: string | null
  city: string | null
  postal_code: string | null
  requires_delivery: boolean
  subtotal_toman: string
  total_toman: string
  stock_hold_expires_at: string | null
  stock_hold_valid: boolean
  quote: Quote | null
}
const data = ref<QuoteStatus | null>(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const carrier = ref('')
const reference = ref('')
const fee = ref('')
const valid = computed(() =>
  carrier.value.trim().length >= 2 && reference.value.trim().length >= 3 &&
  /^(0|[1-9][0-9]{0,7})$/.test(fee.value) && BigInt(fee.value || '0') <= 10000000n)
const canQuote = computed(() => data.value?.status === 'pending_payment' &&
  data.value.requires_delivery && data.value.stock_hold_valid &&
  data.value.quote?.status !== 'accepted')

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.fetch<{ data: QuoteStatus }>(
      api.endpoint('/api/v1/admin/sandbox/orders/' + encodeURIComponent(props.orderId) + '/shipping-quote'),
    )
    data.value = response.data
  } catch (err: unknown) {
    const details = err as { data?: { statusMessage?: string } }
    error.value = details.data?.statusMessage || 'بارگذاری وضعیت هزینه ارسال ممکن نشد؛ محیط آزمایشی و نشست مدیر را بررسی کن.'
    data.value = null
  } finally { loading.value = false }
}

async function submit() {
  if (!valid.value || !canQuote.value || saving.value) return
  if (!window.confirm('هزینه ارسال فقط در دیتابیس آزمایشی ثبت شود؟ مبلغ باید از استعلام دستی واقعی یا داده تست مشخص باشد.')) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    await api.fetch(api.endpoint('/api/v1/admin/sandbox/orders/' +
      encodeURIComponent(props.orderId) + '/shipping-quote'), {
      method: 'POST',
      body: {
        carrier_name: carrier.value.trim(),
        source_reference: reference.value.trim(),
        fee_toman: fee.value,
      },
    })
    await refresh()
    notice.value = 'پیشنهاد هزینه ارسال ثبت شد؛ مشتری باید مبلغ دقیق را تأیید کند.'
  } catch (err: unknown) {
    const details = err as { data?: { statusMessage?: string } }
    error.value = details.data?.statusMessage || 'ثبت هزینه ارسال ناموفق بود.'
  } finally { saving.value = false }
}
async function sweep() {
  if (!window.confirm('رزروهای منقضی‌شده سفارش‌های آزمایشی لغو و آزاد شوند؟')) return
  saving.value = true
  error.value = ''
  try {
    const response = await api.fetch<{ data: { expired_orders: number } }>(
      api.endpoint('/api/v1/admin/sandbox/orders/sweep-expired'), { method: 'POST' },
    )
    notice.value = response.data.expired_orders + ' رزرو آزمایشی منقضی‌شده آزاد شد.'
    await refresh()
  } catch {
    error.value = 'آزادسازی رزروهای منقضی ناموفق بود.'
  } finally { saving.value = false }
}
onMounted(() => { void refresh() })
</script>

<template>
  <section class="dz-shipping-admin dzadmin-card" aria-labelledby="shipping-quote-heading">
    <div class="dz-shipping-admin-head">
      <div>
        <p class="dzadmin-kicker">SANDBOX / MANUAL SHIPPING</p>
        <h2 id="shipping-quote-heading">استعلام دستی هزینه ارسال (فقط آزمایشی)</h2>
        <p>این بخش به شرکت حمل‌ونقل وصل نیست و برای سفارش واقعی قابل‌استفاده نیست؛ مبلغ را باید مدیر پس از بررسی وارد کند.</p>
      </div>
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="loading || saving" @click="refresh">تازه‌سازی</Button>
    </div>
    <p v-if="error" role="alert" class="dzadmin-notice">{{ error }}</p>
    <p v-if="notice" role="status" class="dzadmin-success">{{ notice }}</p>
    <p v-if="loading" role="status">در حال دریافت سفارش آزمایشی...</p>
    <template v-if="data">
      <div class="dz-shipping-admin-status">
        <span>سفارش: <strong>{{ data.status }}</strong></span>
        <span>مقصد: <strong>{{ data.province || '—' }} / {{ data.city || '—' }}</strong></span>
        <span>وضعیت رزرو: <strong>{{ data.stock_hold_valid ? 'معتبر' : 'منقضی/نامعتبر' }}</strong></span>
        <span v-if="data.stock_hold_expires_at">انقضای رزرو: <strong>{{ new Date(data.stock_hold_expires_at).toLocaleString('fa-IR') }}</strong></span>
      </div>
      <div v-if="data.quote" class="dz-shipping-admin-quote">
        <p><strong>آخرین استعلام:</strong> {{ data.quote.carrier_name }} — {{ data.quote.source_reference }}</p>
        <p><strong>مبلغ:</strong> {{ Number(data.quote.fee_toman).toLocaleString('fa-IR') }} تومان</p>
        <p><strong>وضعیت:</strong> {{ data.quote.status === 'accepted' ? 'تأییدشده توسط مشتری' : data.quote.expired ? 'منقضی‌شده' : 'منتظر پذیرش مشتری' }}</p>
      </div>
      <form v-if="canQuote" class="dz-shipping-admin-form" @submit.prevent="submit">
        <label>نام روش ارسال یا شرکت
          <input v-model.trim="carrier" maxlength="100" autocomplete="off" placeholder="مثلاً شرکت حمل تست">
        </label>
        <label>مرجع استعلام یا کد رهگیری داخلی
          <input v-model.trim="reference" maxlength="180" autocomplete="off" placeholder="مثلاً TEST-QUOTE-001">
        </label>
        <label>هزینه ارسال آزمایشی به تومان
          <input v-model.trim="fee" type="text" dir="ltr" inputmode="numeric" placeholder="15000">
        </label>
        <Button type="submit" class="dzadmin-button" variant="primary" size="sm" :disabled="!valid || saving">ثبت استعلام ۱۵ دقیقه‌ای</Button>
      </form>
      <p v-else class="dzadmin-note">برای این سفارش فعلاً امکان ثبت یا تغییر استعلام وجود ندارد.</p>
      <Button type="button" class="dzadmin-button" variant="ghost" size="sm" :disabled="saving" @click="sweep">پاک‌سازی رزروهای آزمایشی منقضی‌شده</Button>
    </template>
  </section>
</template>

<style scoped>
.dz-shipping-admin{display:grid;gap:17px}
.dz-shipping-admin-head{display:flex;justify-content:space-between;align-items:start;flex-wrap:wrap;gap:14px}
.dz-shipping-admin-head h2{margin:6px 0;font-size:20px}
.dz-shipping-admin-head p{max-width:670px;color:var(--color-muted);font-size:12px;line-height:1.9;margin:0}
.dz-shipping-admin-status{display:flex;gap:10px;flex-wrap:wrap}
.dz-shipping-admin-status span{font-size:12px;border-radius:10px;background:var(--color-surface);border:1px solid var(--color-info-shade-45);padding:10px;color:var(--color-muted)}
.dz-shipping-admin-status strong{color:var(--color-info-tint-75)}
.dz-shipping-admin-quote{border-radius:12px;border:1px solid var(--color-info-shade-60);background:color-mix(in srgb, var(--color-info-shade-30) 20%, transparent);padding:14px;color:var(--color-foreground);font-size:12px;line-height:1.9}
.dz-shipping-admin-quote p{margin:4px 0}
.dz-shipping-admin-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));align-items:end;gap:14px}
.dz-shipping-admin-form label{display:grid;gap:8px;color:var(--color-foreground);font-size:12px}
.dz-shipping-admin-form input{background:var(--color-primary-foreground);color:var(--color-foreground);border:1px solid var(--color-info-shade-45);border-radius:10px;padding:12px;min-width:0;width:100%}
.dz-shipping-admin-form button{min-height:44px}
</style>
