<script setup lang="ts">
import { formatToman } from '~/utils/commerce'
useHead({ title:'تأیید رزرو آزمایشی | DROPZONE',meta:[{name:'robots',content:'noindex,nofollow'}] })
const api=useCommerceApi()
const account=useAccount()
const route=useRoute()
const config=useRuntimeConfig().public
const identity=useState<number>('dropzone-customer-identity-revision',()=>0)
const changing=useState<boolean>('dropzone-customer-identity-changing',()=>false)
const localEnabled=ref(false)
const id=computed(()=>typeof route.params.id==='string'?route.params.id:'')
const signedIn=computed(()=>account.isReal&&!!account.user.value&&!changing.value)
interface Draft {
  id:string;order_number:string;status:string;subtotal_toman:string;shipping_toman:string;total_toman:string
  items:Array<{sku:string;title:string;quantity:number;line_total_toman:string}>
  shipping:{province:string;city:string;carrier_name:string;service_name:string;fee_toman:string}|null
  expires_at:string|null;server_now:string;hold_valid:boolean;payment_enabled:false
}
const order=ref<Draft|null>(null)
const loading=ref(false)
const error=ref('')
const remaining=ref(0)
let generation=0
let timer: ReturnType<typeof setInterval> | undefined
let deadline=0
const money=(value:string)=>formatToman(value,'fa')+' تومان'
const countdown=computed(()=>Math.floor(remaining.value/60)+':'+String(remaining.value%60).padStart(2,'0'))
function tick(){remaining.value=Math.max(0,Math.floor((deadline-performance.now())/1000))}
async function load(){
  const active=++generation
  order.value=null
  remaining.value=0
  deadline=0
  error.value=''
  loading.value=false
  if(!localEnabled.value||!signedIn.value||!id.value)return
  loading.value=true
  const started=performance.now()
  try{
    const response=await api.fetch<{data:Draft,sandbox_harness:true}>(api.endpoint('/api/v1/sandbox/operational-drafts/'+encodeURIComponent(id.value)))
    if(active!==generation)return
    if(response.sandbox_harness!==true||response.data.payment_enabled!==false||response.data.id!==id.value)throw new Error('Invalid sandbox response')
    order.value=response.data
    const duration=response.data.expires_at ? Date.parse(response.data.expires_at)-Date.parse(response.data.server_now):0
    deadline=started+(response.data.hold_valid&&Number.isFinite(duration)?Math.max(0,duration):0)
    tick()
  }catch{if(active===generation)error.value='سفارش آزمایشی برای این نشست در دسترس نیست یا دریافت اطلاعات ناموفق بود.'}
  finally{if(active===generation)loading.value=false}
}
watch([id,()=>account.user.value?.id,identity,changing],()=>{void load()})
onMounted(()=>{
  localEnabled.value=api.enabled&&String(config.sandboxCheckoutEnabled)==='true'&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  timer=setInterval(tick,1000)
  void load()
})
onBeforeUnmount(()=>{generation++;if(timer!==undefined)clearInterval(timer)})
async function cancel(){
  if(!order.value||order.value.status!=='pending_payment'||loading.value||!signedIn.value)return
  if(!window.confirm('رزرو آزمایشی لغو شود؟ این کار اقلام را به سبد برنمی‌گرداند.'))return
  const active=++generation
  loading.value=true
  error.value=''
  try{
    await api.fetch(api.endpoint('/api/v1/sandbox/operational-drafts/'+encodeURIComponent(order.value.id)+'/cancel'),{method:'POST',body:{}})
    if(active===generation)await load()
  }catch{
    if(active===generation){order.value=null;error.value='نتیجه لغو تأیید نشد؛ وضعیت را دوباره از سرور دریافت کن.'}
  }finally{if(active===generation)loading.value=false}
}
</script>

<template>
  <div class="storefront dz-store min-h-screen" dir="rtl">
    <SiteHeader />
    <main class="mx-auto max-w-3xl px-4 py-10 sm:px-8 grid gap-6">
      <h1 class="text-3xl font-bold">تأیید رزرو آزمایشی</h1>
      <p class="rounded-xl bg-primary/10 p-4 text-primary-tint-50">این صفحه رسید خرید یا پرداخت نیست. هیچ ارسال واقعی انجام نمی‌شود.</p>
      <p v-if="!localEnabled">این رابط در محیط فعلی فعال نیست.</p>
      <p v-else-if="!signedIn">برای مشاهده رزرو با حساب آزمایشی وارد شو.</p>
      <template v-else>
        <p v-if="loading" role="status">در حال بررسی وضعیت سفارش…</p>
        <p v-if="error" role="alert" class="text-primary-tint-50">{{ error }}</p>
        <Button type="button" variant="secondary" :disabled="loading" @click="load">تازه‌سازی وضعیت</Button>
        <section v-if="order" class="rounded-xl dz-glass-card p-5 grid gap-4">
          <h2 class="text-xl font-bold">سفارش #{{ order.order_number }}</h2>
          <p v-if="order.status==='cancelled'">رزرو لغو شده است.</p>
          <template v-else-if="order.status==='pending_payment'">
            <p v-if="order.hold_valid&&remaining>0">زمان تقریبی باقی‌مانده رزرو: <bdi class="text-2xl tabular-nums font-bold">{{ countdown }}</bdi></p>
            <p v-else class="text-primary-tint-50">مهلت رزرو پایان یافته یا وضعیت آن معتبر نیست. تا تأیید سرور، آزادسازی موجودی قطعی نیست.</p>
          </template>
          <p v-else>وضعیت سفارش نیاز به بررسی دارد.</p>
          <div v-for="line in order.items" :key="line.sku" class="flex flex-wrap justify-between gap-3 border-b border-border/40 py-3">
            <span>{{ line.title }} × {{ line.quantity }}</span><strong>{{ money(line.line_total_toman) }}</strong>
          </div>
          <p>جمع کالا: {{ money(order.subtotal_toman) }}</p>
          <p v-if="order.shipping">ارسال استعلامی به {{ order.shipping.province }} / {{ order.shipping.city }} · {{ order.shipping.carrier_name }} / {{ order.shipping.service_name }} · {{ money(order.shipping_toman) }}</p>
          <strong class="text-xl">جمع آزمایشی: {{ money(order.total_toman) }}</strong>
          <OperationalPaymentSimulation :key="order.id" :order-id="order.id" :total="order.total_toman" :active="order.status==='pending_payment' && order.hold_valid && remaining>0" />
          <OperationalDigitalDeliveryPreview :key="'digital-preview:'+order.id" :order-id="order.id" :active="order.status==='pending_payment' && order.hold_valid && remaining>0 && !loading" />
          <OperationalShipmentTracking v-if="order.shipping" :key="'tracking:'+order.id" :order-id="order.id" :order-status="order.status" :active="order.status==='pending_payment' && order.hold_valid && remaining>0 && !loading" />
          <OperationalReturnRehearsal v-if="order.shipping" :key="'return:'+order.id" :order-id="order.id" :active="order.status==='pending_payment' && order.hold_valid && remaining>0 && !loading" />
          <Button v-if="order.status==='pending_payment'" type="button" :disabled="loading" variant="danger" @click="cancel">لغو رزرو آزمایشی</Button>
        </section>
      </template>
      <NuxtLink class="underline" to="/sandbox/operational-checkout">بازگشت به سفارش‌های آزمایشی</NuxtLink>
    </main>
    <SiteFooter />
  </div>
</template>
<style scoped>
.dz-glass-card { background:var(--dz-panel-background); box-shadow:var(--dz-panel-shadow); }
</style>
