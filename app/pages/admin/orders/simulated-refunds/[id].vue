<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { adminToman, adminOrderDate } from '~/utils/adminOrders'
definePageMeta({layout:false,middleware:['commerce-admin']})
useHead({title:'بازگشت وجه آزمایشی | DROPZONE',meta:[{name:'robots',content:'noindex,nofollow'}]})
const route=useRoute()
const api=useCommerceApi()
const config=useRuntimeConfig().public
const id=computed(()=>typeof route.params.id==='string'?route.params.id:'')
const enabled=ref(false)
interface Ledger {
  order_id:string;order_status:string;simulation_id:string|null;outcome:string|null
  simulated_refunded_toman:string;simulated_remaining_toman:string|null;refund_count:string
  refunds:Array<{id:string;amount_toman:string;created_at:string}>
  can_simulate_refund:boolean;simulation_only:true;payment_verified:false;payment_enabled:false
}
type RefundBody={simulation_id:string;request_key:string;amount_toman:string;expected_remaining_toman:string}
const ledger=ref<Ledger|null>(null)
const pending=ref<RefundBody|null>(null)
const amount=ref('')
const busy=ref(false)
const error=ref('')
const notice=ref('')
let generation=0
const endpoint=()=>api.endpoint('/api/v1/admin/orders/'+encodeURIComponent(id.value)+'/simulated-refunds')
function validAmount(value:string,balance:string|null){
  return /^[1-9][0-9]{0,17}$/.test(value) && !!balance && /^[0-9]{1,18}$/.test(balance) && BigInt(value)<=BigInt(balance)
}
const canSubmit=computed(()=>!!ledger.value?.can_simulate_refund && validAmount(amount.value,ledger.value.simulated_remaining_toman) && !busy.value && !pending.value)
async function read(active:number){
  const response=await api.fetch<{data:Ledger}>(endpoint())
  if(active!==generation)return
  const data=response.data
  if(data.order_id!==id.value||data.simulation_only!==true||data.payment_enabled!==false||data.payment_verified!==false)
    throw new Error('Invalid simulation response')
  ledger.value=data
}
async function load(){
  if(!enabled.value||!id.value||busy.value)return
  const active=++generation
  busy.value=true
  error.value=''
  ledger.value=null
  try{await read(active)}
  catch{if(active===generation)error.value='دفتر آزمایشی در دسترس نیست؛ نشست مدیر و محیط محلی را بررسی کن.'}
  finally{if(active===generation)busy.value=false}
}
watch(id,()=>{generation++;ledger.value=null;pending.value=null;amount.value='';busy.value=false;error.value='';notice.value='';void load()},{flush:'sync'})
onMounted(()=>{
  enabled.value=api.enabled&&String(config.sandboxCheckoutEnabled)==='true'&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  void load()
})
onBeforeUnmount(()=>{generation++})
async function submit(){
  if(!enabled.value||busy.value)return
  if(!pending.value){
    const current=ledger.value
    if(!canSubmit.value||!current?.simulation_id||!current.simulated_remaining_toman)return
    if(!window.confirm('ثبت بازگشت وجه صرفاً آزمایشی به مبلغ '+adminToman(amount.value)+'؟ هیچ وجه واقعی جابه‌جا نمی‌شود.'))return
    pending.value={simulation_id:current.simulation_id,request_key:crypto.randomUUID().replaceAll('-',''),amount_toman:amount.value,expected_remaining_toman:current.simulated_remaining_toman}
  }
  const active=++generation
  busy.value=true
  error.value=''
  notice.value=''
  try{
    const response=await api.fetch<{data:{id:string;simulation_only:true;payment_enabled:false;payment_verified:false}}>(endpoint(),{method:'POST',body:pending.value})
    if(active!==generation)return
    if(response.data.simulation_only!==true||response.data.payment_enabled!==false||response.data.payment_verified!==false)
      throw new Error('Invalid simulation response')
    pending.value=null
    amount.value=''
    notice.value='ثبت رویداد آزمایشی توسط سرور تأیید شد.'
    ledger.value=null
    await read(active)
  }catch{
    if(active===generation){
      ledger.value=null
      error.value=pending.value?'نتیجه قطعی نیست یا درخواست رد شده است. پیش از تلاش تازه، تاریخچه را بررسی کن؛ تلاش مجدد همان کلید و مبلغ را حفظ می‌کند.':'ثبت تأیید شد ولی دریافت تاریخچه ناموفق بود. دوباره تازه‌سازی کن.'
    }
  }finally{if(active===generation)busy.value=false}
}
function abandon(){
  if(busy.value||!pending.value||!ledger.value)return
  if(!window.confirm('تاریخچه تازه را بررسی کردی؟ کنار گذاشتن تلاش قبلی هیچ رویداد ثبت‌شده‌ای را حذف نمی‌کند.'))return
  pending.value=null
  amount.value=''
  error.value=''
}
</script>
<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">ORDERS / SIMULATED REFUND</p>
        <h1 class="dzadmin-heading">مدیریت بازگشت وجه آزمایشی</h1>
      </div>
      <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/orders/payment-reconciliation">بازگشت به تطبیق تراکنش‌ها</Button>
    </div>
    <p class="dzadmin-notice mb-4" role="note">فقط sandbox محلی؛ هیچ بازپرداخت بانکی یا تغییر موجودی انجام نمی‌شود.</p>
    <p v-if="!enabled">این رابط در محیط فعلی فعال نیست.</p>
    <template v-else>
      <Button class="dzadmin-button mb-4" variant="secondary" size="sm" type="button" :disabled="busy" @click="load">تازه‌سازی دفتر آزمایشی</Button>
      <p v-if="busy" role="status">در حال بررسی…</p>
      <p v-if="error" class="dzadmin-notice mb-4" role="alert">{{ error }}</p>
      <p v-if="notice" role="status" class="mb-4">{{ notice }}</p>
      <section v-if="ledger" class="dzadmin-card grid gap-4 mb-6">
        <h2>مانده و تاریخچه آزمایشی</h2>
        <p>جمع بازگشت ثبت‌شده: {{ adminToman(ledger.simulated_refunded_toman) }}</p>
        <p>مانده: {{ ledger.simulated_remaining_toman!==null?adminToman(ledger.simulated_remaining_toman):'ناموجود' }}</p>
        <form v-if="ledger.can_simulate_refund&&!pending" class="grid gap-3" @submit.prevent="submit">
          <label class="grid gap-2">مبلغ به تومان (اعداد انگلیسی)
            <input v-model.trim="amount" inputmode="numeric" maxlength="18" class="dzadmin-search" required autocomplete="off">
          </label>
          <div class="flex flex-wrap gap-3">
            <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy" @click="amount=ledger.simulated_remaining_toman||''">تمام مانده</Button>
            <Button type="submit" class="dzadmin-button" variant="primary" size="sm" :disabled="!canSubmit">ثبت بازگشت آزمایشی</Button>
          </div>
        </form>
        <p v-else-if="!pending">ثبت بازگشت جدید مجاز نیست یا مانده پایان یافته است.</p>
        <p v-if="!ledger.refunds.length">رویدادی ثبت نشده است.</p>
        <div v-else class="grid gap-2">
          <div v-for="row in ledger.refunds" :key="row.id" class="flex flex-wrap justify-between gap-3 border-t border-border/40 py-3">
            <strong>{{ adminToman(row.amount_toman) }}</strong><time :datetime="row.created_at">{{ adminOrderDate(row.created_at) }}</time>
          </div>
        </div>
      </section>
      <section v-if="pending" class="dzadmin-card grid gap-3">
        <p>تلاش قبلی: {{ adminToman(pending.amount_toman) }}</p>
        <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy" @click="submit">تلاش مجدد با همان کلید</Button>
        <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy||!ledger" @click="abandon">پس از بررسی تاریخچه، کنار گذاشتن تلاش</Button>
      </section>
    </template>
  </AdminShell>
</template>
