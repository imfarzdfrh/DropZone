<script setup lang="ts">
const props=defineProps<{orderId:string}>()
const api=useCommerceApi()
type Kind='digital'|'physical'
type Step='reviewed'|'prepared'|'handoff_rehearsed'
interface State {
  order_id:string;order_status:string;eligible:boolean
  groups:Array<{kind:Kind;next_step:Step|null;events:Array<{id:string;step:Step;created_at:string}>}>
  simulation_only:true;payment_verified:false;live_fulfillment_enabled:false
}
type Intent={kind:Kind;step:Step;request_key:string}
const state=ref<State|null>(null)
const pending=ref<Intent|null>(null)
const enabled=ref(false)
const busy=ref(false)
const error=ref('')
let generation=0
const config=useRuntimeConfig().public
const labels:Record<Step,string>={reviewed:'بررسی آزمایشی',prepared:'آماده‌سازی آزمایشی',handoff_rehearsed:'تمرین تحویل'}
const endpoint=()=>api.endpoint('/api/v1/admin/orders/'+encodeURIComponent(props.orderId)+'/fulfillment-rehearsal')
async function read(active:number){
  const response=await api.fetch<{data:State}>(endpoint())
  if(active!==generation)return
  const data=response.data
  if(data.order_id!==props.orderId||data.simulation_only!==true||data.payment_verified!==false||data.live_fulfillment_enabled!==false)
    throw new Error('Invalid rehearsal state')
  state.value=data
}
async function load(){
  if(!enabled.value||busy.value)return
  const active=++generation
  busy.value=true
  error.value=''
  state.value=null
  try{await read(active)}
  catch{if(active===generation)error.value='تاریخچه تمرین در دسترس نیست؛ محیط محلی، نشست و Migration 020 را بررسی کن.'}
  finally{if(active===generation)busy.value=false}
}
watch(()=>props.orderId,()=>{generation++;pending.value=null;state.value=null;busy.value=false;error.value='';void load()},{flush:'sync'})
onMounted(()=>{
  enabled.value=api.enabled&&String(config.sandboxCheckoutEnabled)==='true'&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  void load()
})
onBeforeUnmount(()=>{generation++})
async function submit(kind?:Kind,step?:Step|null){
  if(!enabled.value||busy.value)return
  if(!pending.value){
    if(!kind||!step||!state.value?.eligible||state.value.groups.find(group=>group.kind===kind)?.next_step!==step)return
    if(!window.confirm('فقط مرحله آزمایشی ثبت شود؟ هیچ کالا یا کدی تحویل داده نمی‌شود.'))return
    pending.value={kind,step,request_key:crypto.randomUUID().replaceAll('-','')}
  }
  const active=++generation
  busy.value=true
  error.value=''
  try{
    await api.fetch(endpoint(),{method:'POST',body:pending.value})
    if(active!==generation)return
    pending.value=null
    state.value=null
    await read(active)
  }catch{if(active===generation){state.value=null;error.value='ثبت یا دریافت تاریخچه تأیید نشد؛ وضعیت را تازه‌سازی کن. تلاش مجدد همان کلید را حفظ می‌کند.'}}
  finally{if(active===generation)busy.value=false}
}
function abandon(){
  if(busy.value||!pending.value||!state.value)return
  if(window.confirm('تاریخچه را بررسی کردی؟ کنار گذاشتن تلاش، رویداد ثبت‌شده را حذف نمی‌کند.'))pending.value=null
}
</script>
<template>
  <section v-if="enabled" class="dzadmin-card grid gap-4 mt-6" aria-label="تمرین تحویل">
    <div class="flex flex-wrap justify-between gap-3">
      <h2>تمرین مراحل تحویل — sandbox</h2>
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy" @click="load">تازه‌سازی</Button>
    </div>
    <p class="dzadmin-notice">صرفاً ثبت تمرین روی سفارش آزمایشی دارای رزرو معتبر. هیچ کد، کالا یا پیام واقعی ارسال نمی‌شود.</p>
    <p v-if="busy" role="status">در حال بررسی…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="state">
      <p v-if="!state.eligible" class="dzadmin-note">تمرین جدید در وضعیت فعلی مجاز نیست؛ تاریخچه محفوظ است.</p>
      <div v-for="group in state.groups" :key="group.kind" class="grid gap-3 rounded-xl border border-[var(--color-raised)] p-4">
        <h3>{{ group.kind==='digital'?'گروه دیجیتال':'گروه فیزیکی' }}</h3>
        <p v-if="!group.events.length">هنوز مرحله‌ای ثبت نشده است.</p>
        <ol v-else class="grid gap-2">
          <li v-for="event in group.events" :key="event.id">{{ labels[event.step] }} · <time :datetime="event.created_at">{{ new Date(event.created_at).toLocaleString('fa-IR') }}</time></li>
        </ol>
        <Button v-if="group.next_step&&!pending" type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy" @click="submit(group.kind,group.next_step)">ثبت {{ labels[group.next_step] }}</Button>
      </div>
    </template>
    <div v-if="pending" class="grid gap-2">
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy" @click="submit()">تلاش مجدد با همان کلید</Button>
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy||!state" @click="abandon">پس از بررسی تاریخچه، کنار گذاشتن تلاش</Button>
    </div>
  </section>
</template>
