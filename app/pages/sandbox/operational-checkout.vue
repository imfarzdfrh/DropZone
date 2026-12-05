<script setup lang="ts">
import { formatToman } from '~/utils/commerce'
import { normalizeDeliveryAddress, validDeliveryAddress, type DeliveryAddress } from '~/utils/checkoutAddress'

useHead({ title: 'ثبت سفارش آزمایشی | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })
const api = useCommerceApi()
const account = useAccount()
const cart = useCommerceCart()
const config = useRuntimeConfig().public
const localEnabled = ref(false)
const allowed = ref(false)
const loading = ref(false)
const error = ref('')
interface RecentDraft { id: string; order_number: string; status: string; total_toman: string }
interface Estimate {
  subtotal_toman: string; indicative_total_toman: string | null; review_ready: boolean
  requires_delivery: boolean; blockers: string[]
  lines: Array<{ variant_id: string; title_fa: string; variant_title: string; quantity: number; line_total_toman: string }>
  shipping: { request_id: string; quote_id: string; province: string; city: string; fee_toman: string; expires_at: string } | null
}
const recent = ref<RecentDraft[]>([])
const estimate = ref<Estimate | null>(null)
const address = reactive<DeliveryAddress>({ recipient_name:'',phone:'',province:'',city:'',address:'',postal_code:'',delivery_note:'' })
const identity = useState<number>('dropzone-customer-identity-revision',()=>0)
const changing = useState<boolean>('dropzone-customer-identity-changing',()=>false)
const owner = computed(()=>JSON.stringify([account.user.value?.id ?? null,identity.value,changing.value]))
const signedIn = computed(()=>account.isReal && !!account.user.value && !changing.value)
let generation = 0
const intent = ref<Record<string,unknown> | null>(null)
const cartVersion = computed(()=>JSON.stringify(cart.cart.value?.data.items.map(i=>[i.variant_id,i.quantity,i.unit_price_toman,i.is_available]) || []))
const reviewedCart = ref('')
const ready = computed(()=>allowed.value && signedIn.value && estimate.value?.review_ready &&
  !cart.busy.value && cartVersion.value===reviewedCart.value &&
  (!estimate.value.requires_delivery || (!!estimate.value.shipping && validDeliveryAddress(normalizeDeliveryAddress(address)))))
const money = (value:string)=>formatToman(value,'fa')+' تومان'
function reset(){
  generation++
  allowed.value=false
  loading.value=false
  recent.value=[]
  estimate.value=null
  intent.value=null
  error.value=''
  Object.assign(address,{recipient_name:'',phone:'',province:'',city:'',address:'',postal_code:'',delivery_note:''})
}
async function recover(){
  if(!localEnabled.value || !signedIn.value || loading.value)return
  const active=++generation
  loading.value=true
  error.value=''
  try{
    const response=await api.fetch<{data:RecentDraft[],sandbox_harness:true,payment_enabled:false}>(api.endpoint('/api/v1/sandbox/operational-drafts'))
    if(active!==generation)return
    allowed.value=response.sandbox_harness===true && response.payment_enabled===false
    recent.value=allowed.value?response.data:[]
  }catch{
    if(active===generation){allowed.value=false;recent.value=[];error.value='محیط آزمایشی یا نشست معتبر در دسترس نیست.'}
  }finally{if(active===generation)loading.value=false}
}
watch(owner,()=>{reset();void recover()})
watch(cartVersion,()=>{estimate.value=null})
onMounted(()=>{
  localEnabled.value=api.enabled && String(config.sandboxCheckoutEnabled)==='true' &&
    ['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  void recover()
})
onBeforeUnmount(()=>{generation++})
async function review(){
  if(!allowed.value||!signedIn.value||loading.value||intent.value)return
  const active=++generation
  loading.value=true
  error.value=''
  estimate.value=null
  try{
    const latest=await cart.refresh()
    if(active!==generation)return
    if(!latest)throw new Error('Cart unavailable')
    const version=cartVersion.value
    const response=await api.fetch<{data:Estimate}>(api.endpoint('/api/v1/checkout/proforma'))
    if(active!==generation||version!==cartVersion.value)return
    estimate.value=response.data
    reviewedCart.value=version
    address.province=response.data.shipping?.province||''
    address.city=response.data.shipping?.city||''
  }catch{if(active===generation)error.value='بازبینی سبد ناموفق بود. دوباره تلاش کن.'}
  finally{if(active===generation)loading.value=false}
}
async function submit(){
  if(!allowed.value||!signedIn.value||loading.value)return
  if(!intent.value){
    const value=estimate.value
    if(!ready.value||!value)return
    if(!window.confirm('رزرو آزمایشی ثبت شود؟ اقلام سبد آزمایشی پاک می‌شوند؛ هیچ پرداخت واقعی انجام نمی‌شود.'))return
    const shipping=value.shipping
    intent.value={
      request_key:crypto.randomUUID().replaceAll('-',''),expected_subtotal_toman:value.subtotal_toman,
      ...(value.requires_delivery && shipping ? {shipping:{request_id:shipping.request_id,quote_id:shipping.quote_id,
        expected_fee_toman:shipping.fee_toman,address:normalizeDeliveryAddress(address)}} : {}),
    }
  }
  const active=++generation
  loading.value=true
  error.value=''
  try{
    const response=await api.fetch<{data:{id:string},sandbox_harness:true,payment_verified:false}>(
      api.endpoint('/api/v1/sandbox/operational-drafts'),{method:'POST',body:intent.value})
    if(active!==generation)return
    if(response.sandbox_harness!==true || response.payment_verified!==false)throw new Error('Invalid sandbox response')
    await navigateTo('/sandbox/operational-confirmation/'+encodeURIComponent(response.data.id))
    if(active===generation)void cart.refresh()
  }catch{
    if(active===generation)error.value='نتیجه ثبت قطعی نیست یا درخواست رد شده است. با همان کلید دوباره تلاش کن یا سفارش‌های اخیر را بررسی کن.'
  }finally{if(active===generation)loading.value=false}
}
async function abandon(){
  if(loading.value||!intent.value)return
  await recover()
  if(allowed.value && window.confirm('سفارش‌های اخیر را بررسی کردی؟ کنار گذاشتن تلاش قبلی، سفارش ثبت‌شده را لغو نمی‌کند.')){
    intent.value=null
    estimate.value=null
  }
}
</script>

<template>
  <div class="storefront dz-store min-h-screen" dir="rtl">
    <SiteHeader />
    <main class="mx-auto max-w-4xl px-4 py-10 sm:px-8 grid gap-6">
      <h1 class="text-3xl font-bold">ثبت سفارش آزمایشی</h1>
      <p class="rounded-xl bg-primary/10 p-4 text-primary-tint-50">فقط محیط محلی و دیتابیس دورریختنی؛ از داده واقعی گیرنده استفاده نکن. هیچ خرید، پرداخت یا ارسال واقعی انجام نمی‌شود.</p>
      <p v-if="!localEnabled">این رابط در محیط فعلی فعال نیست.</p>
      <p v-else-if="!signedIn">برای ادامه با حساب آزمایشی وارد شو. <NuxtLink class="underline" to="/login?redirect=%2Fsandbox%2Foperational-checkout">ورود</NuxtLink></p>
      <template v-else>
        <p v-if="error" role="alert" class="text-primary-tint-50">{{ error }}</p>
        <Button v-if="!allowed" type="button" variant="secondary" :disabled="loading" @click="recover">بررسی دسترسی محیط آزمایشی</Button>
        <template v-else>
          <section class="grid gap-3 rounded-xl p-5 dz-glass-card">
            <h2 class="text-xl font-bold">پیش‌نویس‌های اخیر</h2>
            <NuxtLink class="underline" to="/sandbox/notifications">مرکز اعلان‌های آزمایشی</NuxtLink>
            <Button type="button" :disabled="loading" variant="secondary" @click="recover">تازه‌سازی فهرست</Button>
            <p v-if="!recent.length">هنوز پیش‌نویسی ثبت نشده است.</p>
            <NuxtLink v-for="order in recent" :key="order.id" class="underline" :to="'/sandbox/operational-confirmation/'+order.id">#{{ order.order_number }} · {{ money(order.total_toman) }} · {{ order.status==='cancelled'?'لغوشده':'در انتظار' }}</NuxtLink>
          </section>
          <section v-if="!intent" class="grid gap-4">
            <CommerceShippingQuote v-if="!loading && String(config.shippingQuotesEnabled)==='true'" />
            <Button type="button" :disabled="loading" variant="secondary" @click="review">بازبینی مبلغ و استعلام فعلی</Button>
            <div v-if="estimate" class="grid gap-4 rounded-xl dz-glass-card p-5">
              <div v-for="line in estimate.lines" :key="line.variant_id" class="flex flex-wrap justify-between gap-3">
                <span>{{ line.title_fa }} · {{ line.variant_title }} × {{ line.quantity }}</span><strong>{{ money(line.line_total_toman) }}</strong>
              </div>
              <p>جمع کالا: {{ money(estimate.subtotal_toman) }}</p>
              <p v-if="!estimate.review_ready" role="status">سبد، تأیید کالا یا استعلام ارسال هنوز آماده نیست. پس از رفع موارد دوباره بازبینی کن.</p>
              <template v-else>
                <p v-if="estimate.shipping">ارسال به {{ estimate.shipping.province }} / {{ estimate.shipping.city }}: {{ money(estimate.shipping.fee_toman) }}</p>
                <strong v-if="estimate.indicative_total_toman">جمع آزمایشی: {{ money(estimate.indicative_total_toman) }}</strong>
                <form class="grid gap-4" @submit.prevent="submit">
                  <div v-if="estimate.requires_delivery" class="grid gap-3 sm:grid-cols-2">
                    <label class="grid gap-2">گیرنده آزمایشی<input v-model.trim="address.recipient_name" maxlength="100" required class="rounded-lg border p-3" autocomplete="off"></label>
                    <label class="grid gap-2">تلفن آزمایشی<input v-model.trim="address.phone" maxlength="24" required class="rounded-lg border p-3" autocomplete="off"></label>
                    <label class="grid gap-2">استان<input v-model="address.province" readonly class="rounded-lg border p-3"></label>
                    <label class="grid gap-2">شهر<input v-model="address.city" readonly class="rounded-lg border p-3"></label>
                    <label class="grid gap-2 sm:col-span-2">نشانی آزمایشی<textarea v-model.trim="address.address" maxlength="500" required class="rounded-lg border p-3" autocomplete="off" /></label>
                    <label class="grid gap-2">کد پستی (اختیاری)<input v-model.trim="address.postal_code" maxlength="20" class="rounded-lg border p-3" autocomplete="off"></label>
                  </div>
                  <Button type="submit" :disabled="!ready||loading" variant="primary">ثبت رزرو آزمایشی</Button>
                </form>
              </template>
            </div>
          </section>
          <section v-else class="grid gap-3 rounded-xl p-5 dz-glass-card">
            <p>تلاش ثبت سفارش با همان اطلاعات و کلید محفوظ است.</p>
            <Button type="button" :disabled="loading" variant="secondary" @click="submit">تلاش مجدد با همان درخواست</Button>
            <Button type="button" :disabled="loading" variant="secondary" @click="abandon">بررسی فهرست و کنار گذاشتن تلاش</Button>
          </section>
        </template>
      </template>
      <NuxtLink to="/cart" class="underline">بازگشت به سبد</NuxtLink>
    </main>
    <SiteFooter />
  </div>
</template>
<style scoped>
.dz-glass-card { background:var(--dz-panel-background); box-shadow:var(--dz-panel-shadow); }
</style>
