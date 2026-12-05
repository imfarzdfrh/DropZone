<script setup lang="ts">
useHead({title:'اعلان‌های آزمایشی | DROPZONE',meta:[{name:'robots',content:'noindex,nofollow'}]})
const api=useCommerceApi()
const account=useAccount()
const config=useRuntimeConfig().public
const revision=useState<number>('dropzone-customer-identity-revision',()=>0)
const changing=useState<boolean>('dropzone-customer-identity-changing',()=>false)
const localEnabled=ref(false)
const authorized=computed(()=>localEnabled.value&&account.isReal&&!!account.user.value&&!changing.value)
interface Notification {
  order_id:string;order_number:string;event_key:string;kind:string;created_at:string;read_at:string|null
}
interface Feed {
  notifications:Notification[];unread_recent:number;limit:number
  simulation_only:true;external_delivery_enabled:false;payment_verified:false
}
const feed=ref<Feed|null>(null)
const busy=ref(false)
const error=ref('')
const unreadOnly=ref(false)
const visible=computed(()=>feed.value?.notifications.filter(item=>!unreadOnly.value||!item.read_at)??[])
const endpoint=()=>api.endpoint('/api/v1/sandbox/notifications')
const labels:Record<string,string>={
  reserved:'رزرو آزمایشی ثبت شد',customer_cancelled:'رزرو لغو شد',hold_expired:'مهلت رزرو پایان یافت و رزرو آزاد شد',
  simulated_success:'نتیجه پرداخت آزمایشی موفق ثبت شد',simulated_failure:'نتیجه پرداخت آزمایشی ناموفق ثبت شد',
  refund_recorded_test:'رویداد بازگشت وجه آزمایشی ثبت شد',digital_allocated_test:'تخصیص دیجیتال آزمایشی ثبت شد',
  digital_handoff_test:'تمرین تحویل دیجیتال ثبت شد',shipment_created_test:'مرسوله آزمایشی ساخته شد',
  packed_test:'تمرین بسته‌بندی ثبت شد',dispatch_test:'تمرین ارسال ثبت شد',delivery_test:'تمرین تحویل ثبت شد',
  return_requested_test:'درخواست مرجوعی آزمایشی ثبت شد',approved_test:'مرجوعی آزمایشی تأیید شد',
  rejected_test:'مرجوعی آزمایشی رد شد',
}
let generation=0
function clear(){generation++;feed.value=null;busy.value=false;error.value='';unreadOnly.value=false}
async function requestFeed(key?:string){
  if(!authorized.value||busy.value)return
  const active=++generation
  busy.value=true;error.value=''
  if(!key)feed.value=null
  try{
    const response=await api.fetch<{data:Feed;sandbox_harness:true}>(endpoint(),key?{method:'POST',body:{event_key:key}}:undefined)
    if(active!==generation||!authorized.value)return
    const data=response.data
    if(response.sandbox_harness!==true||data.simulation_only!==true||data.external_delivery_enabled!==false||data.payment_verified!==false)
      throw new Error('Invalid notification response')
    feed.value=data
  }catch{if(active===generation){feed.value=null;error.value='دریافت یا ثبت وضعیت اعلان ناموفق بود. دوباره تازه‌سازی کن.'}}
  finally{if(active===generation)busy.value=false}
}
watch([()=>account.user.value?.id,revision,changing],()=>{clear();void requestFeed()},{flush:'sync'})
onMounted(()=>{
  localEnabled.value=api.enabled&&String(config.sandboxCheckoutEnabled)==='true'&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  void requestFeed()
})
onBeforeUnmount(clear)
</script>
<template>
  <div class="storefront dz-store min-h-screen" dir="rtl">
    <SiteHeader />
    <main class="mx-auto max-w-4xl px-4 py-10 sm:px-8 grid gap-6">
      <h1 class="text-3xl font-bold">مرکز اعلان‌های آزمایشی</h1>
      <p class="rounded-xl bg-primary/10 p-4">اعلان‌ها از تاریخچه ثبت‌شده در محیط آزمایشی خوانده می‌شوند. هیچ پرداخت، ارسال، پیامک یا ایمیل واقعی انجام نمی‌شود.</p>
      <p v-if="!localEnabled">این رابط در محیط فعلی فعال نیست.</p>
      <p v-else-if="!authorized">برای مشاهده اعلان‌ها با حساب آزمایشی وارد شو.</p>
      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="secondary" :disabled="busy" @click="requestFeed()">تازه‌سازی اعلان‌ها</Button>
          <p v-if="feed" role="status">{{ feed.unread_recent }} خوانده‌نشده در {{ feed.notifications.length }} اعلان اخیر</p>
        </div>
        <p v-if="busy" role="status">در حال بررسی…</p>
        <p v-if="error" role="alert">{{ error }}</p>
        <template v-if="feed">
          <label class="flex items-center gap-2"><input v-model="unreadOnly" type="checkbox"> فقط خوانده‌نشده‌ها</label>
          <p v-if="!visible.length">اعلانی برای نمایش وجود ندارد.</p>
          <article v-for="item in visible" :key="item.event_key" class="rounded-xl border border-border/40 p-4 grid gap-3">
            <div class="flex flex-wrap justify-between gap-3">
              <strong>{{ labels[item.kind]||'رویداد آزمایشی ثبت شد' }}</strong>
              <span v-if="!item.read_at" class="text-primary-tint-50 text-sm">خوانده‌نشده</span>
            </div>
            <time class="text-sm" :datetime="item.created_at">{{ new Date(item.created_at).toLocaleString('fa-IR') }}</time>
            <div class="flex flex-wrap items-center gap-3">
              <NuxtLink class="underline" :to="'/sandbox/operational-confirmation/'+item.order_id">سفارش #{{ item.order_number }}</NuxtLink>
              <Button v-if="!item.read_at" type="button" variant="secondary" size="sm" :disabled="busy" @click="requestFeed(item.event_key)">علامت‌گذاری به‌عنوان خوانده‌شده</Button>
            </div>
          </article>
          <p class="text-sm">حداکثر ۵۰ رویداد اخیر؛ این فهرست تاریخچه کامل یا وضعیت لحظه‌ای سفارش نیست.</p>
        </template>
      </template>
      <NuxtLink class="underline" to="/sandbox/operational-checkout">بازگشت به سفارش‌های آزمایشی</NuxtLink>
    </main>
    <SiteFooter />
  </div>
</template>
