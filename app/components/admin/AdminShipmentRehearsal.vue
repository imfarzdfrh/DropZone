<script setup lang="ts">
const props=defineProps<{orderId:string}>()
const api=useCommerceApi()
const config=useRuntimeConfig().public
type Step='packed_test'|'dispatch_test'|'delivery_test'
type Parcel={weight_grams:number;length_mm:number;width_mm:number;height_mm:number}
interface State {
  order_id:string;has_physical:boolean;can_create:boolean;eligible:boolean;consistent:boolean
  shipment:{id:string;tracking_reference:string;parcel_count:number;total_weight_grams:number}|null
  parcels:Array<Parcel&{parcel_number:number}>;events:Array<{id:string;step:Step;created_at:string}>
  next_step:Step|null;simulation_only:true;real_shipping_enabled:false;payment_verified:false
}
type Intent={kind:'create';request_key:string;parcels:Parcel[]}|{kind:'event';request_key:string;step:Step}
const state=ref<State|null>(null)
const pending=ref<Intent|null>(null)
const blank=()=>({weight_grams:0,length_mm:0,width_mm:0,height_mm:0})
const parcels=ref<Parcel[]>([blank()])
const enabled=ref(false)
const busy=ref(false)
const error=ref('')
let generation=0
const labels:Record<Step,string>={packed_test:'تمرین بسته‌بندی',dispatch_test:'تمرین ارسال',delivery_test:'تمرین تحویل'}
const endpoint=(suffix='shipment-rehearsal')=>api.endpoint('/api/v1/admin/orders/'+encodeURIComponent(props.orderId)+'/'+suffix)
const within=(n:number,min:number,max:number)=>Number.isInteger(n)&&n>=min&&n<=max
const valid=computed(()=>parcels.value.length>=1&&parcels.value.length<=30&&parcels.value.every(p=>within(p.weight_grams,1,100000)&&within(p.length_mm,10,3000)&&within(p.width_mm,10,3000)&&within(p.height_mm,10,3000)))
async function read(active:number){
  const response=await api.fetch<{data:State}>(endpoint())
  if(active!==generation)return
  const value=response.data
  if(value.order_id!==props.orderId||value.simulation_only!==true||value.real_shipping_enabled!==false||value.payment_verified!==false)
    throw new Error('Invalid shipment rehearsal response')
  state.value=value
}
async function load(){
  if(!enabled.value||busy.value)return
  const active=++generation
  busy.value=true;state.value=null;error.value=''
  try{await read(active)}
  catch{if(active===generation)error.value='دریافت مرسوله آزمایشی ناموفق بود.'}
  finally{if(active===generation)busy.value=false}
}
watch(()=>props.orderId,()=>{generation++;pending.value=null;state.value=null;parcels.value=[blank()];busy.value=false;void load()},{flush:'sync'})
onMounted(()=>{
  enabled.value=api.enabled&&String(config.sandboxCheckoutEnabled)==='true'&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  void load()
})
onBeforeUnmount(()=>{generation++})
async function submit(kind?:'create'|'event'){
  if(!enabled.value||busy.value)return
  if(!pending.value){
    if(kind==='create'&&state.value?.can_create&&valid.value){
      if(!window.confirm('ابعاد و وزن فرضی در مرسوله آزمایشی ثبت شود؟'))return
      pending.value={kind,request_key:crypto.randomUUID().replaceAll('-',''),parcels:parcels.value.map(p=>({...p}))}
    }else if(kind==='event'&&state.value?.next_step){
      if(!window.confirm('فقط مرحله آزمایشی ثبت شود؟ هیچ ارسال واقعی انجام نمی‌شود.'))return
      pending.value={kind,request_key:crypto.randomUUID().replaceAll('-',''),step:state.value.next_step}
    }else return
  }
  const intent=pending.value
  const active=++generation
  busy.value=true;error.value=''
  try{
    if(intent.kind==='create')await api.fetch(endpoint(),{method:'POST',body:{request_key:intent.request_key,parcels:intent.parcels}})
    else await api.fetch(endpoint('shipment-rehearsal-event'),{method:'POST',body:{request_key:intent.request_key,step:intent.step}})
    if(active!==generation)return
    pending.value=null;state.value=null
    await read(active)
  }catch{if(active===generation){state.value=null;error.value='نتیجه قطعی نیست؛ وضعیت را تازه‌سازی کن و در صورت نیاز با همان کلید دوباره تلاش کن.'}}
  finally{if(active===generation)busy.value=false}
}
function abandon(){
  if(!busy.value&&state.value&&pending.value&&window.confirm('پس از بررسی تاریخچه، تلاش قبلی کنار گذاشته شود؟'))pending.value=null
}
</script>
<template>
  <section v-if="enabled" class="dzadmin-card grid gap-4 mt-6" aria-label="مرسوله آزمایشی">
    <div class="flex flex-wrap justify-between gap-3">
      <h2>بسته‌بندی و مرسوله آزمایشی</h2>
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="busy" @click="load">تازه‌سازی</Button>
    </div>
    <p class="dzadmin-note">ابعاد فرضی و رهگیری ساختگی؛ هیچ رزرو یا ارسال واقعی انجام نمی‌شود.</p>
    <p v-if="busy" role="status">در حال بررسی…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="state">
      <p v-if="!state.has_physical">این سفارش کالای فیزیکی ندارد.</p>
      <form v-else-if="state.can_create&&!pending" class="grid gap-4" @submit.prevent="submit('create')">
        <fieldset v-for="(parcel,index) in parcels" :key="index" class="grid gap-3 rounded-xl border border-[var(--color-raised)] p-4">
          <legend>بسته {{ index+1 }}</legend>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="dzadmin-field">وزن فرضی (گرم)<input v-model.number="parcel.weight_grams" type="number" min="1" max="100000" required></label>
            <label class="dzadmin-field">طول (میلی‌متر)<input v-model.number="parcel.length_mm" type="number" min="10" max="3000" required></label>
            <label class="dzadmin-field">عرض (میلی‌متر)<input v-model.number="parcel.width_mm" type="number" min="10" max="3000" required></label>
            <label class="dzadmin-field">ارتفاع (میلی‌متر)<input v-model.number="parcel.height_mm" type="number" min="10" max="3000" required></label>
          </div>
          <Button type="button" variant="secondary" size="sm" :disabled="busy||parcels.length===1" @click="parcels.splice(index,1)">حذف بسته</Button>
        </fieldset>
        <div class="flex flex-wrap gap-3">
          <Button type="button" variant="secondary" size="sm" :disabled="busy||parcels.length>=30" @click="parcels.push(blank())">افزودن بسته</Button>
          <Button type="submit" variant="primary" size="sm" :disabled="busy||!valid">ثبت مرسوله آزمایشی</Button>
        </div>
      </form>
      <template v-else-if="state.shipment">
        <p>شناسه رهگیری ساختگی: <bdi class="break-all">{{ state.shipment.tracking_reference }}</bdi></p>
        <p>تعداد بسته: {{ state.shipment.parcel_count }} · وزن کل: {{ state.shipment.total_weight_grams }} گرم</p>
        <div v-for="parcel in state.parcels" :key="parcel.parcel_number" class="border-t border-border/40 py-2">
          بسته {{ parcel.parcel_number }} · {{ parcel.weight_grams }} گرم · {{ parcel.length_mm }} × {{ parcel.width_mm }} × {{ parcel.height_mm }} میلی‌متر
        </div>
        <p v-if="!state.consistent" role="alert">مغایرت بسته‌بندی نیازمند بررسی است.</p>
        <ol class="grid gap-2"><li v-for="event in state.events" :key="event.id">{{ labels[event.step] }} · <time :datetime="event.created_at">{{ new Date(event.created_at).toLocaleString('fa-IR') }}</time></li></ol>
        <Button v-if="state.next_step&&!pending" type="button" variant="secondary" size="sm" :disabled="busy" @click="submit('event')">ثبت {{ labels[state.next_step] }}</Button>
        <p v-else-if="!state.eligible">ثبت رویداد جدید مجاز نیست؛ تاریخچه محفوظ است.</p>
        <p v-else-if="state.events.length===1&&state.consistent">برای تمرین ارسال، مرحله تمرین تحویل گروه فیزیکی را کامل کن و این بخش را تازه‌سازی کن.</p>
      </template>
      <p v-else-if="!pending">برای ساخت مرسوله، رزرو و نتیجه آزمایشی معتبر و تمرین آماده‌سازی فیزیکی لازم است.</p>
    </template>
    <template v-if="pending">
      <Button type="button" variant="secondary" size="sm" :disabled="busy" @click="submit()">تلاش مجدد با همان کلید</Button>
      <Button type="button" variant="secondary" size="sm" :disabled="busy||!state" @click="abandon">کنار گذاشتن پس از بررسی</Button>
    </template>
  </section>
</template>
