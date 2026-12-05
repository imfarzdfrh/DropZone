<script setup lang="ts">
const props=defineProps<{orderId:string;orderStatus:string;active:boolean}>()
const api=useCommerceApi()
const account=useAccount()
const revision=useState<number>('dropzone-customer-identity-revision',()=>0)
const changing=useState<boolean>('dropzone-customer-identity-changing',()=>false)
type Step='packed_test'|'dispatch_test'|'delivery_test'
interface Tracking {
  order_id:string;order_status:string
  status:'not_applicable'|'waiting'|'unavailable'|'cancelled'|'needs_review'|'tracking_preview'
  destination:{province:string;city:string}|null
  history:{tracking_reference:string;parcel_count:number;created_at:string;events:Array<{step:Step;created_at:string}>}|null
  simulation_only:true;real_shipping_enabled:false;payment_verified:false
}
const tracking=ref<Tracking|null>(null)
const busy=ref(false)
const error=ref('')
const authorized=computed(()=>account.isReal&&!!account.user.value&&!changing.value)
let generation=0
const labels:Record<Step,string>={packed_test:'تمرین بسته‌بندی',dispatch_test:'تمرین ارسال',delivery_test:'تمرین تحویل'}
const statuses:Record<Tracking['status'],string>={
  not_applicable:'مرسوله فیزیکی برای این سفارش وجود ندارد.',
  waiting:'مرسوله آزمایشی هنوز ساخته نشده است.',
  unavailable:'رزرو یا شرایط تمرین فعلی معتبر نیست.',
  cancelled:'رزرو لغو شده است؛ رویدادهای قبلی فقط تاریخچه تمرین هستند.',
  needs_review:'اطلاعات مرسوله نیازمند بررسی است.',
  tracking_preview:'تاریخچه تمرین مرسوله در دسترس است.',
}
function clear(){
  generation++;tracking.value=null;busy.value=false;error.value=''
}
async function load(){
  if(!authorized.value||busy.value)return
  const active=++generation
  busy.value=true;tracking.value=null;error.value=''
  try{
    const response=await api.fetch<{data:Tracking;sandbox_harness:true}>(api.endpoint('/api/v1/sandbox/operational-drafts/'+encodeURIComponent(props.orderId)+'/shipment-tracking'))
    if(active!==generation||!authorized.value)return
    const data=response.data
    if(response.sandbox_harness!==true||data.order_id!==props.orderId||data.simulation_only!==true||
       data.real_shipping_enabled!==false||data.payment_verified!==false)
      throw new Error('Invalid tracking preview')
    tracking.value=data
  }catch{if(active===generation)error.value='دریافت تاریخچه آزمایشی ناموفق بود. دوباره بررسی کن.'}
  finally{if(active===generation)busy.value=false}
}
watch([()=>props.orderId,()=>props.orderStatus,()=>props.active,()=>account.user.value?.id,revision,changing],()=>{
  clear()
  if(import.meta.client)void load()
},{flush:'sync'})
onMounted(()=>{void load()})
onBeforeUnmount(clear)
</script>
<template>
  <section v-if="authorized" class="rounded-xl bg-primary/10 p-4 grid gap-4" aria-label="رهگیری آزمایشی سفارش">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-xl font-bold">رهگیری مرسوله آزمایشی</h2>
      <Button type="button" variant="secondary" :disabled="busy" @click="load">تازه‌سازی رهگیری</Button>
    </div>
    <p>این بخش فقط تاریخچه شبیه‌سازی را نمایش می‌دهد. کد رهگیری ساختگی است و هیچ کالایی ارسال نشده است.</p>
    <p v-if="busy" role="status">در حال دریافت تاریخچه…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="tracking">
      <p role="status">{{ statuses[tracking.status] }}</p>
      <p v-if="tracking.destination">مقصد آزمایشی: {{ tracking.destination.province }} / {{ tracking.destination.city }}</p>
      <div v-if="tracking.history" class="grid gap-3 rounded-xl border border-border/40 p-4">
        <p>مرجع ساختگی: <bdi dir="ltr" class="break-all">{{ tracking.history.tracking_reference }}</bdi></p>
        <p>تعداد بسته فرضی: {{ tracking.history.parcel_count }}</p>
        <ol class="grid gap-3">
          <li class="border-s-2 border-border/60 ps-3">
            <strong>ساخت مرسوله آزمایشی</strong>
            <time class="block text-sm" :datetime="tracking.history.created_at">{{ new Date(tracking.history.created_at).toLocaleString('fa-IR') }}</time>
          </li>
          <li v-for="event in tracking.history.events" :key="event.step" class="border-s-2 border-border/60 ps-3">
            <strong>{{ labels[event.step] }}</strong>
            <time class="block text-sm" :datetime="event.created_at">{{ new Date(event.created_at).toLocaleString('fa-IR') }}</time>
          </li>
        </ol>
      </div>
      <p class="text-sm">وضعیت مربوط به آخرین بررسی سرور است؛ برای مشاهده تغییرات، تازه‌سازی کن.</p>
    </template>
  </section>
</template>
