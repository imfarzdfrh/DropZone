<script setup lang="ts">
const props=defineProps<{orderId:string;admin?:boolean;active?:boolean}>()
const api=useCommerceApi()
const account=useAccount()
const revision=useState<number>('dropzone-customer-identity-revision',()=>0)
const changing=useState<boolean>('dropzone-customer-identity-changing',()=>false)
const config=useRuntimeConfig().public
type Reason='damaged'|'wrong_item'|'defective'|'changed_mind'|'other'
type Decision='approved_test'|'rejected_test'
interface State {
  order_id:string;order_status:string;has_physical:boolean;can_request:boolean;can_review:boolean
  request:{id:string;reason:Reason;created_at:string;decision:Decision|null;decided_at:string|null}|null
  simulation_only:true;real_return_enabled:false;payment_verified:false;refund_enabled:false
}
type Intent={request_key:string;reason:Reason}|{request_key:string;decision:Decision}
const reasons:Record<Reason,string>={damaged:'آسیب‌دیدگی',wrong_item:'کالای اشتباه',defective:'نقص کالا',changed_mind:'انصراف',other:'سایر'}
const state=ref<State|null>(null)
const pending=ref<Intent|null>(null)
const reason=ref<Reason>('damaged')
const busy=ref(false)
const error=ref('')
const enabled=ref(false)
let generation=0
const authorized=computed(()=>enabled.value&&(props.admin||(!changing.value&&account.isReal&&!!account.user.value)))
const endpoint=()=>api.endpoint('/api/v1/'+(props.admin?'admin/orders/':'sandbox/operational-drafts/')+encodeURIComponent(props.orderId)+'/return-rehearsal')
function clear(){generation++;state.value=null;pending.value=null;busy.value=false;error.value=''}
async function read(active:number){
  const response=await api.fetch<{data:State;sandbox_harness:true}>(endpoint())
  if(active!==generation||!authorized.value)return
  const data=response.data
  if(response.sandbox_harness!==true||data.order_id!==props.orderId||data.simulation_only!==true||
    data.real_return_enabled!==false||data.payment_verified!==false||data.refund_enabled!==false)throw new Error('Invalid return preview')
  state.value=data
}
async function load(){
  if(!authorized.value||busy.value)return
  const active=++generation
  busy.value=true;state.value=null;error.value=''
  try{await read(active)}
  catch{if(active===generation)error.value='دریافت وضعیت مرجوعی آزمایشی ناموفق بود.'}
  finally{if(active===generation)busy.value=false}
}
watch([()=>props.orderId,()=>props.admin,()=>account.user.value?.id,revision,changing],()=>{clear();void load()},{flush:'sync'})
watch(()=>props.active,()=>{generation++;state.value=null;busy.value=false;void load()},{flush:'sync'})
onMounted(()=>{
  enabled.value=api.enabled&&String(config.sandboxCheckoutEnabled)==='true'&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  void load()
})
onBeforeUnmount(clear)
async function submit(decision?:Decision){
  if(!authorized.value||busy.value)return
  if(!pending.value){
    if(props.admin?(!decision||!state.value?.can_review):(!props.active||!state.value?.can_request))return
    if(!window.confirm('فقط رویداد مرجوعی آزمایشی ثبت شود؟ هیچ کالا یا وجه واقعی جابه‌جا نمی‌شود.'))return
    const key=crypto.randomUUID().replaceAll('-','')
    pending.value=props.admin&&decision?{request_key:key,decision}:{request_key:key,reason:reason.value}
  }
  const active=++generation
  busy.value=true;error.value=''
  try{
    await api.fetch(endpoint(),{method:'POST',body:pending.value})
    if(active!==generation||!authorized.value)return
    pending.value=null;state.value=null
    await read(active)
  }catch{if(active===generation){state.value=null;error.value='نتیجه قطعی نیست؛ پس از بررسی تاریخچه با همان کلید دوباره تلاش کن.'}}
  finally{if(active===generation)busy.value=false}
}
function abandon(){
  if(!busy.value&&state.value&&pending.value&&window.confirm('پس از بررسی وضعیت، تلاش قبلی کنار گذاشته شود؟'))pending.value=null
}
</script>
<template>
  <section v-if="authorized" class="rounded-xl border border-border/40 p-4 grid gap-4 mt-4" aria-label="مرجوعی آزمایشی">
    <div class="flex flex-wrap justify-between gap-3">
      <h2 class="text-xl font-bold">درخواست مرجوعی آزمایشی</h2>
      <Button type="button" variant="secondary" size="sm" :disabled="busy" @click="load">تازه‌سازی</Button>
    </div>
    <p>صرفاً تمرین فرایند مرجوعی؛ هیچ بازگشت کالا یا وجه واقعی انجام نمی‌شود.</p>
    <p v-if="busy" role="status">در حال بررسی…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="state">
      <p v-if="!state.has_physical">این سفارش کالای فیزیکی ندارد.</p>
      <template v-else-if="state.request">
        <p>دلیل ثبت‌شده: {{ reasons[state.request.reason] }}</p>
        <p>تاریخ درخواست: {{ new Date(state.request.created_at).toLocaleString('fa-IR') }}</p>
        <p role="status">{{ state.request.decision==='approved_test'?'تأیید آزمایشی':state.request.decision==='rejected_test'?'رد آزمایشی':'در انتظار بررسی' }}</p>
        <p v-if="state.request.decided_at">تاریخ تصمیم: {{ new Date(state.request.decided_at).toLocaleString('fa-IR') }}</p>
        <div v-if="admin&&state.can_review&&!pending" class="flex flex-wrap gap-3">
          <Button type="button" variant="primary" :disabled="busy" @click="submit('approved_test')">تأیید آزمایشی</Button>
          <Button type="button" variant="secondary" :disabled="busy" @click="submit('rejected_test')">رد آزمایشی</Button>
        </div>
        <p v-else-if="!state.request.decision&&!state.can_review">ثبت تصمیم جدید در وضعیت فعلی مجاز نیست؛ تاریخچه محفوظ است.</p>
      </template>
      <form v-else-if="!admin&&active&&state.can_request&&!pending" class="grid gap-3" @submit.prevent="submit()">
        <label class="grid gap-2">دلیل مرجوعی
          <select v-model="reason" class="rounded-lg border border-border/40 bg-transparent p-3" :disabled="busy">
            <option v-for="(label,key) in reasons" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
        <Button type="submit" variant="primary" :disabled="busy">ثبت درخواست آزمایشی</Button>
      </form>
      <p v-else>درخواست جدید فقط پس از تکمیل تحویل آزمایشی و با رزرو معتبر مجاز است.</p>
    </template>
    <template v-if="pending">
      <Button type="button" variant="secondary" :disabled="busy" @click="submit()">تلاش مجدد با همان کلید</Button>
      <Button type="button" variant="secondary" :disabled="busy||!state" @click="abandon">کنار گذاشتن پس از بررسی</Button>
    </template>
  </section>
</template>
