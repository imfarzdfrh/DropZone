<script setup lang="ts">
const props=defineProps<{orderId:string;active:boolean}>()
const api=useCommerceApi()
const account=useAccount()
const revision=useState<number>('dropzone-customer-identity-revision',()=>0)
const changing=useState<boolean>('dropzone-customer-identity-changing',()=>false)
interface Preview {
  order_id:string
  status:'not_applicable'|'waiting'|'unavailable'|'preview_ready'
  items:Array<{title:string;sku:string;references:string[]}>
  simulation_only:true
  real_license_delivery_enabled:false
  payment_verified:false
}
const data=ref<Preview|null>(null)
const busy=ref(false)
const error=ref('')
const authorized=computed(()=>props.active&&account.isReal&&!!account.user.value&&!changing.value)
let generation=0
function clear(){
  generation++
  data.value=null
  busy.value=false
  error.value=''
}
watch([()=>props.orderId,()=>props.active,()=>account.user.value?.id,revision,changing],clear,{flush:'sync'})
onBeforeUnmount(clear)
async function load(){
  if(!authorized.value||busy.value)return
  const active=++generation
  busy.value=true
  error.value=''
  data.value=null
  try{
    const response=await api.fetch<{data:Preview;sandbox_harness:true}>(api.endpoint('/api/v1/sandbox/operational-drafts/'+encodeURIComponent(props.orderId)+'/digital-delivery'))
    if(active!==generation||!authorized.value)return
    const value=response.data
    if(response.sandbox_harness!==true||value.order_id!==props.orderId||
      value.simulation_only!==true||value.real_license_delivery_enabled!==false||value.payment_verified!==false)
      throw new Error('Invalid digital delivery preview')
    data.value=value
  }catch{if(active===generation)error.value='پیش‌نمایش تحویل آزمایشی در دسترس نیست؛ دوباره بررسی کن.'}
  finally{if(active===generation)busy.value=false}
}
</script>

<template>
  <section class="rounded-xl bg-primary/10 p-4 grid gap-4" aria-label="تحویل دیجیتال آزمایشی">
    <h2 class="text-xl font-bold">تحویل دیجیتال آزمایشی</h2>
    <p>شناسه‌های این بخش صرفاً ساختگی و غیرقابل فعال‌سازی هستند؛ هیچ لایسنس واقعی تحویل داده نمی‌شود.</p>
    <template v-if="authorized">
      <Button type="button" variant="secondary" :disabled="busy" @click="load">بررسی پیش‌نمایش تحویل</Button>
      <p v-if="busy" role="status">در حال بررسی…</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <template v-if="data">
        <p v-if="data.status==='not_applicable'">این سفارش محصول دیجیتال ندارد.</p>
        <p v-else-if="data.status==='waiting'">تخصیص و تمرین تحویل هنوز کامل نشده است.</p>
        <p v-else-if="data.status==='unavailable'">شرایط نمایش معتبر نیست؛ وضعیت سفارش را بررسی کن.</p>
        <div v-else class="grid gap-3">
          <div v-for="item in data.items" :key="item.sku" class="rounded-lg border border-border/40 p-3 grid gap-2">
            <h3 class="font-bold">{{ item.title }}</h3>
            <bdi v-for="reference in item.references" :key="reference" dir="ltr" class="block break-all select-text font-mono text-sm">{{ reference }}</bdi>
          </div>
          <p>این شناسه‌ها فقط نتیجه بررسی فعلی هستند؛ برای بررسی مجدد از دکمه بالا استفاده کن.</p>
          <Button type="button" variant="secondary" @click="clear">پنهان کردن شناسه‌ها</Button>
        </div>
      </template>
    </template>
    <p v-else>رزرو معتبر برای نمایش شناسه‌های آزمایشی لازم است.</p>
  </section>
</template>
