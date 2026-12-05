<script setup lang="ts">
const props=defineProps<{orderId:string}>()
const api=useCommerceApi()
const enabled=ref(false)
const busy=ref(false)
const error=ref('')
interface State {
  order_id:string;eligible:boolean;allocation:{id:string;created_at:string}|null
  lines:Array<{item_id:string;variant_id:string;sku:string;title:string;quantity:number;available:number;assigned:number}>
  simulation_only:true;real_license_delivery_enabled:false;payment_verified:false
}
type Intent={kind:'batch';variant:string;quantity:number;key:string}|{kind:'allocation';key:string}
const state=ref<State|null>(null)
const pending=ref<Intent|null>(null)
let generation=0
const config=useRuntimeConfig().public
const endpoint=()=>api.endpoint('/api/v1/admin/orders/'+encodeURIComponent(props.orderId)+'/synthetic-licenses')
async function read(active:number){
  const response=await api.fetch<{data:State}>(endpoint())
  if(active!==generation)return
  const data=response.data
  if(data.order_id!==props.orderId||data.simulation_only!==true||data.real_license_delivery_enabled!==false||data.payment_verified!==false)
    throw new Error('Invalid synthetic inventory response')
  state.value=data
}
async function load(){
  if(!enabled.value||busy.value)return
  const active=++generation
  busy.value=true;error.value='';state.value=null
  try{await read(active)}
  catch{if(active===generation)error.value='دریافت موجودی آزمایشی ناموفق بود.'}
  finally{if(active===generation)busy.value=false}
}
watch(()=>props.orderId,()=>{generation++;pending.value=null;state.value=null;busy.value=false;void load()},{flush:'sync'})
onMounted(()=>{
  enabled.value=api.enabled&&String(config.sandboxCheckoutEnabled)==='true'&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  void load()
})
onBeforeUnmount(()=>{generation++})
async function submit(line?:State['lines'][number]){
  if(!enabled.value||busy.value)return
  if(!pending.value){
    if(!state.value?.eligible)return
    if(line){
      const quantity=Math.min(100,Math.max(0,line.quantity-line.available))
      if(!quantity||!window.confirm('فقط '+quantity+' واحد ساختگی ایجاد شود؟'))return
      pending.value={kind:'batch',variant:line.variant_id,quantity,key:crypto.randomUUID().replaceAll('-','')}
    }else{
      if(state.value.lines.some(item=>item.available<item.quantity)||!window.confirm('واحدهای ساختگی به سفارش آزمایشی تخصیص یابند؟'))return
      pending.value={kind:'allocation',key:crypto.randomUUID().replaceAll('-','')}
    }
  }
  const active=++generation
  const intent=pending.value
  busy.value=true;error.value=''
  try{
    if(intent.kind==='batch')await api.fetch(api.endpoint('/api/v1/admin/products/'+encodeURIComponent(intent.variant)+'/synthetic-licenses'),{
      method:'POST',body:{variant_id:intent.variant,quantity:intent.quantity,request_key:intent.key}})
    else await api.fetch(endpoint(),{method:'POST',body:{request_key:intent.key}})
    if(active!==generation)return
    pending.value=null;state.value=null
    await read(active)
  }catch{if(active===generation){state.value=null;error.value=pending.value?'نتیجه قطعی نیست؛ تازه‌سازی و تلاش مجدد با همان کلید.':'ثبت تأیید شد؛ دریافت وضعیت ناموفق بود.'}}
  finally{if(active===generation)busy.value=false}
}
function abandon(){
  if(!busy.value&&state.value&&pending.value&&window.confirm('پس از بررسی وضعیت، تلاش قبلی کنار گذاشته شود؟'))pending.value=null
}
</script>
<template>
  <section v-if="enabled" class="dzadmin-card grid gap-4 mt-6" aria-label="موجودی دیجیتال آزمایشی">
    <div class="flex flex-wrap justify-between gap-3">
      <h2>موجودی و تخصیص دیجیتال آزمایشی</h2>
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy" @click="load">تازه‌سازی</Button>
    </div>
    <p class="dzadmin-note">فقط شناسه ساختگی؛ هیچ کد فعال‌سازی واقعی دریافت یا تحویل داده نمی‌شود.</p>
    <p v-if="busy" role="status">در حال بررسی…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="state">
      <p v-if="!state.lines.length">این سفارش قلم دیجیتال ندارد.</p>
      <div v-for="line in state.lines" :key="line.item_id" class="grid gap-3 rounded-xl border border-[var(--color-raised)] p-4">
        <h3>{{ line.title }}</h3>
        <p>تعداد سفارش: {{ line.quantity }} · موجودی ساختگی آزاد: {{ line.available }} · تخصیص‌یافته: {{ line.assigned }}</p>
        <Button v-if="state.eligible&&line.available<line.quantity&&!pending" type="button" variant="secondary" size="sm" :disabled="busy" @click="submit(line)">ساخت واحد آزمایشی به تعداد کسری</Button>
      </div>
      <p v-if="state.allocation" role="status">تخصیص آزمایشی ثبت شده و در تاریخچه محفوظ است.</p>
      <Button v-else-if="state.eligible&&!pending" type="button" class="dzadmin-button" variant="primary" size="sm" :disabled="busy||state.lines.some(line=>line.available<line.quantity)" @click="submit()">تخصیص تمام اقلام دیجیتال</Button>
      <p v-else-if="state.lines.length&&!pending" class="dzadmin-note">برای تخصیص، تمرین آماده‌سازی دیجیتال و رزرو معتبر لازم است.</p>
    </template>
    <template v-if="pending">
      <Button type="button" variant="secondary" size="sm" :disabled="busy" @click="submit()">تلاش مجدد با همان کلید</Button>
      <Button type="button" variant="secondary" size="sm" :disabled="busy||!state" @click="abandon">کنار گذاشتن پس از بررسی</Button>
    </template>
  </section>
</template>
