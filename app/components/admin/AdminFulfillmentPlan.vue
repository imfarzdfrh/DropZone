<script setup lang="ts">
const props=defineProps<{orderId:string}>()
const api=useCommerceApi()
type Kind='digital'|'physical'|'unknown'
interface Plan {
  order_id:string
  groups:Array<{kind:Kind;units:number;items:Array<{sku:string;title:string;quantity:number;kind:Kind}>}>
  stage:string;issues:string[];order_status:string;simulation_outcome:string|null
  shipping:{province:string;city:string;carrier_name:string;service_name:string}|null
  live_fulfillment_enabled:false;payment_verified:false
  digital_delivery_enabled:false;physical_dispatch_enabled:false
}
const plan=ref<Plan|null>(null)
const loading=ref(false)
const error=ref(false)
let generation=0
const labels:Record<Kind,string>={digital:'محصولات دیجیتال',physical:'محصولات فیزیکی',unknown:'نوع نامشخص'}
const stages:Record<string,string>={needs_review:'نیازمند بررسی',cancelled:'لغوشده',awaiting_verified_payment:'در انتظار تأیید واقعی پرداخت'}
const issues:Record<string,string>={
  missing_items:'اقلام سفارش موجود نیست',unknown_item_kind:'نوع تاریخی کالا ثبت نشده است',
  missing_shipping_snapshot:'اطلاعات استعلام یا نشانی تحویل ناقص است',unexpected_shipping_snapshot:'اطلاعات ارسال غیرمنتظره',
  owner_mismatch:'مالکیت ناسازگار',unexpected_payment_record:'رکورد پرداخت غیرمنتظره',
  unexpected_shipment:'رکورد مرسوله غیرمنتظره',unexpected_order_status:'وضعیت غیرمنتظره سفارش',
}
async function load(){
  const active=++generation
  plan.value=null
  error.value=false
  loading.value=true
  try{
    const response=await api.fetch<{data:Plan;readOnly:true}>(api.endpoint('/api/v1/admin/orders/'+encodeURIComponent(props.orderId)+'/fulfillment-plan'))
    if(active!==generation)return
    if(response.readOnly!==true||response.data.order_id!==props.orderId||response.data.live_fulfillment_enabled!==false||
      response.data.payment_verified!==false||response.data.digital_delivery_enabled!==false||response.data.physical_dispatch_enabled!==false)
      throw new Error('Invalid fulfillment plan')
    plan.value=response.data
  }catch{if(active===generation)error.value=true}
  finally{if(active===generation)loading.value=false}
}
watch(()=>props.orderId,()=>{void load()},{flush:'sync'})
onMounted(()=>{void load()})
onBeforeUnmount(()=>{generation++})
</script>
<template>
  <section class="dzadmin-card grid gap-4 mt-6" aria-label="برنامه تحویل">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2>برنامه آماده‌سازی و تحویل</h2>
      <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="loading" @click="load">تازه‌سازی</Button>
    </div>
    <p class="dzadmin-note">فقط برای بررسی سفارش عملیاتی؛ هیچ ارسال، تحویل کد یا تأیید پرداخت انجام نمی‌شود.</p>
    <p v-if="loading" role="status">در حال بررسی…</p>
    <p v-else-if="error" role="alert" class="dzadmin-notice">برنامه در دسترس نیست. ممکن است سفارش قدیمی باشد یا Migration 019 اعمال نشده باشد.</p>
    <template v-else-if="plan">
      <strong>{{ stages[plan.stage]||'نیازمند بررسی' }}</strong>
      <p v-if="plan.simulation_outcome" class="dzadmin-note">نتیجه شبیه‌سازی، مجوز تحویل نیست.</p>
      <div class="grid gap-4 sm:grid-cols-2">
        <div v-for="group in plan.groups.filter(group=>group.items.length)" :key="group.kind" class="rounded-xl border border-[var(--color-raised)] p-4 grid gap-3">
          <h3>{{ labels[group.kind] }} — {{ group.units }} واحد</h3>
          <div v-for="item in group.items" :key="item.sku" class="flex flex-wrap justify-between gap-2">
            <span>{{ item.title }}</span><strong>{{ item.quantity }}</strong>
          </div>
        </div>
      </div>
      <div v-if="plan.shipping" class="grid gap-2">
        <p>مقصد استعلام: {{ plan.shipping.province }} / {{ plan.shipping.city }}</p>
        <p>{{ plan.shipping.carrier_name }} / {{ plan.shipping.service_name }}</p>
        <p class="dzadmin-note">این اطلاعات فقط استعلام قبلی است؛ رزرو شرکت حمل یا رهگیری واقعی نیست.</p>
      </div>
      <div v-if="plan.issues.length" class="dzadmin-notice" role="status">
        <p v-for="issue in plan.issues" :key="issue">{{ issues[issue]||'نیازمند بررسی' }}</p>
      </div>
    </template>
  </section>
</template>
