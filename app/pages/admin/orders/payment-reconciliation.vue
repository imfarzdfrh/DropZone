<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { adminToman, adminOrderDate } from '~/utils/adminOrders'
definePageMeta({layout:false,middleware:['commerce-admin']})
useHead({title:'تطبیق پرداخت آزمایشی | DROPZONE',meta:[{name:'robots',content:'noindex,nofollow'}]})
const api=useCommerceApi()
const sandboxLinkEnabled=ref(false)
const config=useRuntimeConfig().public
interface Totals {
  operational_orders:string;intents:string;prepared:string;expired:string;cancelled_without_result:string
  simulated_success:string;simulated_failure:string;inconsistent_orders:string;simulated_success_amount_toman:string
  simulated_refunded_amount_toman:string;simulated_refund_count:string
}
interface PaymentRow {
  order_id:string;order_number:string;order_status:string;order_total_toman:string
  intent_id:string|null;intent_amount_toman:string|null;intent_created_at:string|null;intent_expires_at:string|null
  result_id:string|null;outcome:string|null;result_amount_toman:string|null;result_created_at:string|null
  simulated_reference:string|null;issues:string[];simulation_status:string
  simulated_refunded_toman:string;simulated_remaining_toman:string|null;refund_count:string
}
interface Report {
  totals:Totals;rows:PaymentRow[];checked_at:string;limit:number
  simulation_only:true;payment_verified:false;payment_enabled:false
}
const report=ref<Report|null>(null)
const loading=ref(false)
const error=ref(false)
const onlyIssues=ref(false)
const rows=computed(()=>report.value?.rows.filter(row=>!onlyIssues.value||row.issues.length)||[])
const states:Record<string,string>={
  no_intent:'بدون درخواست',prepared:'آماده آزمایش',expired:'منقضی',cancelled:'لغوشده بدون نتیجه',
  simulated_success:'موفق آزمایشی',simulated_failure:'ناموفق آزمایشی',
}
const issueLabels:Record<string,string>={
  owner_mismatch:'مالکیت ناسازگار',unexpected_order_status:'وضعیت غیرمنتظره سفارش',
  unexpected_payment_record:'رکورد پرداخت غیرمنتظره',intent_amount_mismatch:'اختلاف مبلغ درخواست و سفارش',
  result_amount_mismatch:'اختلاف مبلغ نتیجه و درخواست',result_outside_intent_window:'نتیجه خارج از مهلت درخواست',
  refund_ledger_mismatch:'ناسازگاری دفتر بازگشت وجه آزمایشی',
}
async function load(){
  if(loading.value)return
  loading.value=true
  error.value=false
  report.value=null
  try{
    const response=await api.fetch<{data:Report}>(api.endpoint('/api/v1/admin/orders/payment-reconciliation'))
    if(response.data.simulation_only!==true||response.data.payment_verified!==false||response.data.payment_enabled!==false)
      throw new Error('Invalid simulation report')
    report.value=response.data
  }catch{error.value=true}
  finally{loading.value=false}
}
onMounted(()=>{
  sandboxLinkEnabled.value=String(config.sandboxCheckoutEnabled)==='true'&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
  void load()
})
</script>
<template>
  <AdminShell>
    <div class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">ORDERS / PAYMENT SIMULATION</p>
        <h1 class="dzadmin-heading">تطبیق تراکنش‌های آزمایشی</h1>
        <p class="dzadmin-description">گزارش فقط‌خواندنی سازگاری سفارش، درخواست و نتیجه شبیه‌سازی.</p>
      </div>
      <div class="dzadmin-actions">
        <Button class="dzadmin-button" variant="secondary" size="sm" to="/admin/orders">سفارش‌ها</Button>
        <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="loading" @click="load">تازه‌سازی</Button>
      </div>
    </div>
    <p class="dzadmin-notice mb-4" role="note">این گزارش درآمد یا تأیید بانک نیست. هیچ پرداخت واقعی یا اصلاح خودکار سفارش انجام نمی‌شود.</p>
    <p v-if="loading" role="status" class="dzadmin-note">در حال بررسی…</p>
    <p v-else-if="error" role="alert" class="dzadmin-notice">گزارش در دسترس نیست؛ نشست، اتصال و Migrationهای 016 تا 018 را بررسی کن.</p>
    <template v-else-if="report">
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div v-for="metric in [
          {label:'سفارش‌های عملیاتی',value:report.totals.operational_orders},
          {label:'درخواست‌های آزمایشی',value:report.totals.intents},
          {label:'موفق آزمایشی',value:report.totals.simulated_success},
          {label:'ناموفق آزمایشی',value:report.totals.simulated_failure},
          {label:'آماده آزمایش',value:report.totals.prepared},
          {label:'منقضی بدون نتیجه',value:report.totals.expired},
          {label:'لغوشده بدون نتیجه',value:report.totals.cancelled_without_result},
          {label:'سفارش نیازمند بررسی',value:report.totals.inconsistent_orders}
        ]" :key="metric.label" class="dzadmin-card">
          <p class="dzadmin-note">{{ metric.label }}</p>
          <strong class="text-2xl tabular-nums">{{ metric.value }}</strong>
        </div>
      </div>
      <section class="dzadmin-card mb-6 grid gap-3">
        <p>جمع مبالغ نتایج موفق آزمایشی بدون مغایرت شناسایی‌شده</p>
        <strong class="text-xl break-words">{{ adminToman(report.totals.simulated_success_amount_toman) }}</strong>
        <div class="grid gap-2 border-t border-border/40 pt-3">
          <p>بازگشت وجه ثبت‌شده (صرفاً آزمایشی): {{ report.totals.simulated_refund_count }} رویداد</p>
          <strong>{{ adminToman(report.totals.simulated_refunded_amount_toman) }}</strong>
          <p class="dzadmin-note">جمع بازگشت‌های ثبت‌شده شامل رکوردهای نیازمند بررسی نیز هست؛ مانده حساب واقعی نیست.</p>
        </div>
        <p class="dzadmin-note">این مبلغ شامل نتایج تاریخی آزمایش است؛ لغو بعدی سفارش به معنی حذف نتیجه تاریخی نیست.</p>
        <p v-if="report.totals.inconsistent_orders!=='0'" class="dzadmin-notice" role="status">مغایرت نیازمند بررسی دستی است؛ وضعیت یا مبلغ را بدون بررسی تغییر نده.</p>
        <p class="dzadmin-note">آخرین بررسی: {{ adminOrderDate(report.checked_at) }}</p>
      </section>
      <section class="dzadmin-card">
        <div class="flex flex-wrap items-center justify-between gap-4 mb-4">
          <h2>نمونه حداکثر {{ report.limit }} رکورد، با اولویت مغایرت‌ها</h2>
          <label class="flex items-center gap-2"><input v-model="onlyIssues" type="checkbox">فقط موارد ناسازگار در نمونه</label>
        </div>
        <p v-if="!rows.length" class="dzadmin-note">رکوردی در این نما وجود ندارد.</p>
        <div v-else class="dzadmin-table-wrap">
          <table class="dzadmin-table min-w-[850px]">
            <thead><tr><th scope="col">سفارش</th><th scope="col">وضعیت سفارش</th><th scope="col">نتیجه آزمایشی</th><th scope="col">مبلغ سفارش / درخواست / نتیجه</th><th scope="col">بازگشت آزمایشی / باقی‌مانده</th><th scope="col">بررسی</th></tr></thead>
            <tbody><tr v-for="row in rows" :key="row.order_id">
              <td><NuxtLink :to="'/admin/orders/'+row.order_id">#{{ row.order_number }}</NuxtLink>
                <NuxtLink v-if="sandboxLinkEnabled&&row.outcome==='simulated_success'&&row.order_status==='cancelled'&&!row.issues.length" class="block underline mt-2" :to="'/admin/orders/simulated-refunds/'+row.order_id">بازگشت آزمایشی</NuxtLink></td>
              <td>{{ row.order_status==='cancelled'?'لغوشده':row.order_status==='pending_payment'?'در انتظار پرداخت':'غیرمنتظره' }}</td>
              <td>{{ states[row.simulation_status]||'نامشخص' }}</td>
              <td class="whitespace-nowrap"><div>{{ adminToman(row.order_total_toman) }}</div><div>{{ row.intent_amount_toman?adminToman(row.intent_amount_toman):'—' }}</div><div>{{ row.result_amount_toman?adminToman(row.result_amount_toman):'—' }}</div></td>
              <td class="whitespace-nowrap"><div>{{ adminToman(row.simulated_refunded_toman) }}</div><div>{{ row.simulated_remaining_toman!==null?adminToman(row.simulated_remaining_toman):'—' }}</div></td>
              <td><div v-for="issue in row.issues" :key="issue" class="text-primary-tint-50">{{ issueLabels[issue]||'نیازمند بررسی' }}</div><span v-if="!row.issues.length">بدون مغایرت شناسایی‌شده</span></td>
            </tr></tbody>
          </table>
        </div>
      </section>
    </template>
  </AdminShell>
</template>
