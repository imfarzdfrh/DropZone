<script setup lang="ts">
import { formatToman } from '~/utils/commerce'
const props=defineProps<{orderId:string;total:string;active:boolean}>()
const api=useCommerceApi()
const account=useAccount()
const identity=useState<number>('dropzone-customer-identity-revision',()=>0)
const changing=useState<boolean>('dropzone-customer-identity-changing',()=>false)
type Outcome='simulated_success'|'simulated_failure'
interface State {
  order_id:string;order_status:string
  intent:{id:string;amount_toman:string;expires_at:string;status:string}|null
  result:{id:string;outcome:Outcome;simulated_reference:string;created_at:string}|null
  payment_verified:false;payment_enabled:false
}
type IntentBody={request_key:string;expected_total_toman:string}
type ResultBody={intent_id:string;event_key:string;expected_total_toman:string;outcome:Outcome}
const state=ref<State|null>(null)
const busy=ref(false)
const error=ref('')
const retryIntent=ref<IntentBody|null>(null)
const retryResult=ref<ResultBody|null>(null)
const endpoint=(suffix:string)=>api.endpoint('/api/v1/sandbox/operational-drafts/'+encodeURIComponent(props.orderId)+'/'+suffix)
const money=(value:string)=>formatToman(value,'fa')+' تومان'
const owner=computed(()=>JSON.stringify([props.orderId,account.user.value?.id,identity.value,changing.value]))
const authorized=computed(()=>account.isReal&&!!account.user.value&&!changing.value)
let generation=0
function clear(){generation++;state.value=null;busy.value=false;error.value='';retryIntent.value=null;retryResult.value=null}
async function read(active:number){
  const response=await api.fetch<{data:State;sandbox_harness:true}>(endpoint('payment-simulation'))
  if(active!==generation)return
  if(response.sandbox_harness!==true||response.data.payment_enabled!==false||
    response.data.payment_verified!==false||response.data.order_id!==props.orderId)throw new Error('Invalid simulation response')
  state.value=response.data
  if(state.value.intent)retryIntent.value=null
  if(state.value.result)retryResult.value=null
}
async function refresh(){
  if(!authorized.value||busy.value)return
  const active=++generation
  busy.value=true
  error.value=''
  state.value=null
  try{await read(active)}
  catch{if(active===generation)error.value='وضعیت آزمایش دریافت نشد؛ دوباره بررسی کن.'}
  finally{if(active===generation)busy.value=false}
}
watch(owner,()=>{clear();void refresh()},{flush:'sync'})
onMounted(()=>{void refresh()})
onBeforeUnmount(()=>{generation++})
const canPrepare=computed(()=>authorized.value&&props.active&&state.value?.order_status==='pending_payment'&&!state.value.intent&&!busy.value)
const canSimulate=computed(()=>authorized.value&&props.active&&state.value?.order_status==='pending_payment'&&
  state.value.intent?.status==='prepared'&&state.value.intent.amount_toman===props.total&&!state.value.result&&!busy.value)
async function prepare(){
  if(!canPrepare.value)return
  retryIntent.value??={request_key:crypto.randomUUID().replaceAll('-',''),expected_total_toman:props.total}
  const active=++generation
  busy.value=true
  error.value=''
  try{
    await api.fetch(endpoint('payment-intent'),{method:'POST',body:retryIntent.value})
    if(active===generation)await read(active)
  }catch{
    if(active===generation){error.value='نتیجه درخواست مشخص نیست؛ وضعیت را تازه‌سازی کن و در صورت نیاز با همان کلید دوباره تلاش کن.';state.value=null}
  }finally{if(active===generation)busy.value=false}
}
async function simulate(outcome:Outcome){
  const intent=state.value?.intent
  if(!canSimulate.value||!intent)return
  if(retryResult.value&&retryResult.value.outcome!==outcome)return
  if(!retryResult.value&&!window.confirm('فقط نتیجه آزمایشی ثبت شود؟ هیچ پرداخت واقعی انجام نمی‌شود.'))return
  retryResult.value??={intent_id:intent.id,event_key:crypto.randomUUID().replaceAll('-',''),expected_total_toman:props.total,outcome}
  const active=++generation
  busy.value=true
  error.value=''
  try{
    await api.fetch(endpoint('payment-simulation'),{method:'POST',body:retryResult.value})
    if(active===generation)await read(active)
  }catch{
    if(active===generation){error.value='نتیجه ثبت تأیید نشد؛ وضعیت را تازه‌سازی کن. تلاش بعدی با همان نتیجه و کلید انجام می‌شود.';state.value=null}
  }finally{if(active===generation)busy.value=false}
}
</script>
<template>
  <section class="grid gap-4 rounded-xl dz-glass-card p-5" aria-label="شبیه‌ساز پرداخت">
    <h2 class="text-xl font-bold">پرداخت صرفاً آزمایشی</h2>
    <p class="text-primary-tint-50">این شبیه‌ساز درگاه بانکی نیست. هیچ اطلاعات کارت، وجه یا تأیید بانکی دریافت نمی‌شود.</p>
    <Button type="button" variant="secondary" :disabled="busy" @click="refresh">بررسی وضعیت آزمایش</Button>
    <p v-if="busy" role="status">در حال بررسی…</p>
    <p v-if="error" role="alert" class="text-primary-tint-50">{{ error }}</p>
    <template v-if="state">
      <div v-if="state.result" class="grid gap-2 rounded-lg dz-glass-card p-4">
        <strong>{{ state.result.outcome==='simulated_success'?'نتیجه موفق آزمایشی':'نتیجه ناموفق آزمایشی' }}</strong>
        <p>مبلغ آزمایش: {{ money(state.intent?.amount_toman||total) }}</p>
        <p class="break-all">مرجع آزمایشی: <bdi>{{ state.result.simulated_reference }}</bdi></p>
        <p>نتیجه تاریخی است و وضعیت مالی سفارش را تغییر نمی‌دهد.</p>
      </div>
      <template v-else-if="canPrepare">
        <p>مبلغ آزمایش: {{ money(total) }}</p>
        <Button type="button" variant="primary" @click="prepare">{{ retryIntent?'تلاش مجدد با همان درخواست':'آماده‌سازی درخواست آزمایشی' }}</Button>
      </template>
      <template v-else-if="canSimulate">
        <p>مبلغ درخواست: {{ money(state.intent?.amount_toman||total) }}</p>
        <div class="grid gap-3 sm:grid-cols-2">
          <Button type="button" :disabled="!!retryResult&&retryResult.outcome!=='simulated_success'" variant="secondary" @click="simulate('simulated_success')">شبیه‌سازی موفق</Button>
          <Button type="button" :disabled="!!retryResult&&retryResult.outcome!=='simulated_failure'" variant="secondary" @click="simulate('simulated_failure')">شبیه‌سازی ناموفق</Button>
        </div>
      </template>
      <p v-else-if="!busy">ثبت نتیجه جدید در وضعیت فعلی مجاز نیست.</p>
    </template>
  </section>
</template>
<style scoped>
.dz-glass-card { background:var(--dz-panel-background); box-shadow:var(--dz-panel-shadow); }
</style>
