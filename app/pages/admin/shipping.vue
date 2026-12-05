<script setup lang="ts">
import AdminShell from '~/components/admin/AdminShell.vue'
import { formatToman } from '~/utils/commerce'

definePageMeta({layout:false,middleware:['commerce-admin']})
useHead({title:'استعلام هزینه ارسال | DROPZONE',meta:[{name:'robots',content:'noindex,nofollow'}]})
const api=useCommerceApi()
interface RequestRow {
  id:string
  province:string
  city:string
  subtotal_toman:string
  created_at:string
  customer_email:string
  quote_id:string|null
  fee_toman:string|null
  carrier_name:string|null
  service_name:string|null
  quote_status:string|null
  quote_expired:boolean|null
  quote_expires_at:string|null
}
const rows=ref<RequestRow[]>([])
const selected=ref<RequestRow|null>(null)
interface PackageSummary {
  physical_units:number
  measured_weight_grams:number
  fragile_units:number
  lines:Array<{
    variant_id:string; sku:string; quantity:number; weight_grams:number
    length_mm:number; width_mm:number; height_mm:number; fragile:boolean; revision:number
  }>
}
const packageSummary=ref<PackageSummary|null>(null)
const summaryLoading=ref(false)
const summaryReady=ref(false)
const rateCapabilities=ref<{manual:boolean,automatic:boolean,booking:boolean,tracking:boolean,amount_unit:string,currency:string}|null>(null)
let summaryVersion=0
function clearSummary(){
  summaryVersion++
  packageSummary.value=null
  summaryReady.value=false
  rateCapabilities.value=null
  summaryLoading.value=false
}
const weightKg=(grams:number)=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:3}).format(grams/1000)
const page=ref(1)
const total=ref(0)
const loading=ref(false)
const saving=ref(false)
const error=ref('')
const notice=ref('')
const form=reactive({
  carrier_name:'',service_name:'',source_reference:'',fee_toman:'',
  source_confirmed:false,
})
const valid=computed(()=>form.carrier_name.trim().length>=2 &&
  form.service_name.trim().length>=2 && form.source_reference.trim().length>=3 &&
  /^(0|[1-9][0-9]{0,7})$/.test(form.fee_toman) &&
  BigInt(form.fee_toman || '0')<=20000000n && form.source_confirmed)
const money=(amount:string)=>formatToman(amount,'fa')
async function load() {
  if(loading.value)return
  loading.value=true
  selected.value=null
  clearSummary()
  error.value=''
  try {
    const response=await api.fetch<{data:RequestRow[],pagination:{total:number}}>(
      api.endpoint('/api/v1/admin/shipping/requests'),{query:{page:page.value,limit:20}})
    rows.value=response.data
    total.value=response.pagination.total
  } catch (err:unknown) {
    rows.value=[]
    const details=err as {data?:{statusMessage?:string}}
    error.value=details.data?.statusMessage||
      'بارگذاری درخواست‌های ارسال ممکن نشد. فعال‌بودن سرویس و Migration 012 را بررسی کن.'
  } finally {loading.value=false}
}
async function choose(row:RequestRow) {
  if(saving.value||loading.value)return
  clearSummary()
  selected.value=row
  notice.value=''
  error.value=''
  form.carrier_name=''
  form.service_name=''
  form.source_reference=''
  form.fee_toman=''
  form.source_confirmed=false
  const version=summaryVersion
  summaryLoading.value=true
  try {
    const result=await api.fetch<{data:{request_id:string,package_summary:PackageSummary|null,rate_capabilities:NonNullable<typeof rateCapabilities.value>}}>(
      api.endpoint('/api/v1/admin/shipping/requests/'+row.id+'/package-summary'))
    if(version!==summaryVersion||result.data.request_id!==row.id)return
    packageSummary.value=result.data.package_summary
    rateCapabilities.value=result.data.rate_capabilities
    summaryReady.value=true
  } catch {
    if(version===summaryVersion)
      error.value='اطلاعات فعلی مرسوله قابل تأیید نیست. در صورت تغییر سبد یا انقضا، درخواست جدید لازم است.'
  } finally {
    if(version===summaryVersion)summaryLoading.value=false
  }
}
async function quote() {
  if(!selected.value||!summaryReady.value||rateCapabilities.value?.manual!==true||summaryLoading.value||!valid.value||saving.value||selected.value.quote_status==='accepted')return
  if(!window.confirm('آیا مبلغ را از یک منبع واقعی بیرونی استعلام کرده‌ای؟ صرفاً برای پیش‌نمایش ثبت می‌شود و دریافت وجه غیرفعال است.'))return
  saving.value=true
  error.value=''
  notice.value=''
  try {
    await api.fetch(api.endpoint('/api/v1/admin/shipping/requests/'+selected.value.id+'/quote'),{
      method:'POST',body:{
        carrier_name:form.carrier_name.trim(),
        service_name:form.service_name.trim(),
        source_reference:form.source_reference.trim(),
        fee_toman:form.fee_toman,source_confirmed:true,
      },
    })
    notice.value='پیشنهاد ارسال برای ۱۵ دقیقه ثبت شد. مشتری باید مبلغ دقیق را تأیید کند.'
    await load()
  } catch(err:unknown){
    const e=err as {data?:{statusMessage?:string}}
    error.value=e.data?.statusMessage||
      'ثبت نرخ موفق نبود؛ احتمالاً سبد یا تأیید محصول تغییر کرده است.'
  }finally{saving.value=false}
}
onMounted(()=>{void load()})
</script>

<template>
  <AdminShell>
    <header class="dzadmin-section-head">
      <div>
        <p class="dzadmin-kicker">DELIVERY / PRE-CHECKOUT</p>
        <h1 class="dzadmin-heading">استعلام هزینه ارسال</h1>
        <p class="dzadmin-description">ثبت مبلغ استعلام‌شده برای سبد دارای کالای فیزیکی؛ بدون اتصال خودکار شرکت حمل و بدون دریافت پول.</p>
      </div>
      <Button class="dzadmin-button" variant="secondary" size="sm" type="button" :disabled="loading||saving" @click="load">تازه‌سازی</Button>
    </header>
    <section class="dz-ship-admin-warning">
      این بخش هنوز استعلام مستقیم از شرکت حمل‌ونقل ندارد. فقط بعد از گرفتن نرخ قابل‌پیگیری از منبع بیرونی، نام شرکت، خدمت و شماره مرجع را وارد کن.
      درخواست مشتری فقط شامل استان و شهر است، نه آدرس کامل تحویل. سفارش واقعی و پرداخت همچنان غیرفعال است.
    </section>
    <p v-if="error" role="alert" class="dzadmin-notice">{{ error }}</p>
    <p v-if="notice" role="status" class="dzadmin-success">{{ notice }}</p>
    <section class="dzadmin-card dz-ship-admin-list">
      <h2>درخواست‌های مشتریان</h2>
      <p v-if="loading" role="status">در حال دریافت درخواست‌ها…</p>
      <p v-else-if="!rows.length" class="dzadmin-note">درخواستی ثبت نشده است.</p>
      <div v-else class="dz-ship-admin-rows">
        <article
          v-for="row in rows" :key="row.id" class="dz-ship-admin-row"
          :class="{chosen:selected?.id===row.id}">
          <div>
            <strong>{{ row.province }} / {{ row.city }}</strong>
            <small dir="ltr">{{ row.customer_email }}</small>
            <small>جمع کالا: {{ money(row.subtotal_toman) }} تومان</small>
            <small>{{ new Date(row.created_at).toLocaleString('fa-IR') }}</small>
          </div>
          <div class="dz-ship-admin-side">
            <span v-if="row.quote_expired">استعلام منقضی</span>
            <span v-else-if="row.quote_status==='accepted'">تأییدشده توسط مشتری</span>
            <span v-else-if="row.quote_status==='offered'">در انتظار تأیید مشتری</span>
            <span v-else>بدون استعلام</span>
            <strong v-if="row.fee_toman">{{ money(row.fee_toman) }} تومان</strong>
            <Button type="button" class="dzadmin-button" variant="secondary" size="sm" :disabled="saving||loading" @click="choose(row)">بررسی درخواست</Button>
          </div>
        </article>
      </div>
      <div class="dzadmin-actions dz-ship-pages">
        <Button
          type="button" class="dzadmin-button" variant="ghost" size="sm" :disabled="page<=1||loading||saving"
          @click="page--;load()">صفحه قبل</Button>
        <span>صفحه {{ page }} · مجموع {{ total }} درخواست</span>
        <Button
          type="button" class="dzadmin-button" variant="ghost" size="sm" :disabled="loading||saving||page*20>=total"
          @click="page++;load()">صفحه بعد</Button>
      </div>
    </section>
    <section v-if="selected" class="dzadmin-card dz-ship-admin-form">
      <h2>ثبت نرخ برای {{ selected.province }} / {{ selected.city }}</h2>
      <p class="dzadmin-note">مدیر باید نرخ واقعی و قابل استناد را بررسی کند. این عدد در سفارش بانکی یا موجودی اعمال نمی‌شود.</p>
      <p v-if="summaryLoading" role="status">در حال بررسی مشخصات مرسوله…</p>
      <section v-else-if="packageSummary" class="dz-ship-package-summary">
        <h3>مشخصات اندازه‌گیری‌شده برای استعلام</h3>
        <div class="dz-ship-package-metrics">
          <span>تعداد واحد فیزیکی: <strong>{{ packageSummary.physical_units }}</strong></span>
          <span>مجموع وزن بسته‌بندی تکی: <strong>{{ weightKg(packageSummary.measured_weight_grams) }} کیلوگرم</strong></span>
          <span>واحد شکستنی: <strong>{{ packageSummary.fragile_units }}</strong></span>
        </div>
        <div v-for="line in packageSummary.lines" :key="line.variant_id" class="dz-ship-package-line">
          <strong dir="ltr">{{ line.sku }}</strong>
          <span>{{ line.quantity }} عدد · هر واحد {{ weightKg(line.weight_grams) }} کیلوگرم</span>
          <span dir="ltr">{{ line.length_mm }} × {{ line.width_mm }} × {{ line.height_mm }} mm</span>
          <small v-if="line.fragile">شکستنی</small>
        </div>
        <p class="dzadmin-note">تعداد کارتن نهایی، وزن تجمیعی و وزن حجمی باید طبق بسته‌بندی واقعی و قواعد شرکت حمل تعیین شود. این اطلاعات نرخ ارسال نیست.</p>
      </section>
      <p v-else-if="summaryReady" class="dzadmin-note">کنترل مشخصات بسته‌بندی فعال نیست؛ برای استعلام، اطلاعات واقعی مرسوله را جداگانه بررسی کن.</p>
      <div v-if="summaryReady" class="dz-ship-package-metrics" aria-label="روش‌های استعلام ارسال">
        <span v-if="rateCapabilities?.manual">استعلام دستی: فعال</span>
        <span v-else>استعلام دستی: غیرفعال</span>
        <span>اتصال خودکار شرکت حمل: {{ rateCapabilities?.automatic ? 'فعال' : 'غیرفعال' }}</span>
      </div>
      <p v-if="selected.quote_status==='accepted'" class="dzadmin-note">مشتری این پیشنهاد را پذیرفته؛ امکان جایگزینی آن وجود ندارد. در صورت تغییر سبد، درخواست جدید لازم است.</p>
      <form v-else-if="summaryReady && rateCapabilities?.manual" class="dz-ship-form" @submit.prevent="quote">
        <label>شرکت حمل
          <input v-model.trim="form.carrier_name" maxlength="100" required placeholder="نام شرکت حمل‌ونقل">
        </label>
        <label>نوع خدمت
          <input v-model.trim="form.service_name" maxlength="100" required placeholder="مثلاً ارسال عادی">
        </label>
        <label>شماره استعلام یا مرجع قابل پیگیری
          <input v-model.trim="form.source_reference" maxlength="200" required placeholder="شماره اعلام‌شده از منبع واقعی">
        </label>
        <label>هزینه به تومان
          <input v-model.trim="form.fee_toman" inputmode="numeric" dir="ltr" required placeholder="150000">
        </label>
        <label class="dz-ship-consent">
          <input v-model="form.source_confirmed" type="checkbox">
          تأیید می‌کنم مبلغ را از منبع حمل‌ونقل بررسی کرده‌ام و تخمینی تصادفی نیست.
        </label>
        <Button class="dzadmin-button" variant="primary" size="sm" type="submit" :disabled="!summaryReady||!valid||saving||summaryLoading">
          {{ saving ? 'در حال ثبت…' : 'ثبت پیشنهاد ارسال ۱۵ دقیقه‌ای' }}
        </Button>
      </form>
    </section>
  </AdminShell>
</template>

<style scoped>
.dz-ship-admin-warning{border:1px solid var(--color-primary-shade-75);background:color-mix(in srgb, var(--color-primary-shade-60) 9.02%, transparent);border-radius:15px;padding:18px;color:var(--color-primary-tint-75);font-size:13px;line-height:2;margin:16px 0 24px}
.dz-ship-admin-list,.dz-ship-admin-form{display:grid;gap:18px;margin-bottom:22px}
.dz-ship-admin-rows{display:grid;gap:12px}
.dz-ship-admin-row{display:flex;gap:15px;justify-content:space-between;flex-wrap:wrap;border:1px solid var(--color-info-shade-45);border-radius:13px;padding:16px;background:var(--color-surface)}
.dz-ship-admin-row.chosen{border-color:var(--color-info-tint-25)}
.dz-ship-admin-row>div:first-child{display:grid;gap:8px}
.dz-ship-admin-row strong{font-size:14px}
.dz-ship-admin-row small{font-size:12px;color:var(--color-info-tint-25)}
.dz-ship-admin-side{display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:12px;color:var(--color-primary-tint-50)}
.dz-ship-pages{justify-content:center;align-items:center;gap:14px}
.dz-ship-pages span{font-size:12px;color:var(--color-info-tint-25)}
.dz-ship-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.dz-ship-form label{display:grid;gap:9px;color:var(--color-foreground);font-size:13px}
.dz-ship-form input:not([type=checkbox]){min-width:0;border:1px solid var(--color-info-shade-45);background:var(--color-primary-foreground);padding:12px;border-radius:10px;color:var(--color-white)}
.dz-ship-consent{display:flex!important;flex-direction:row;align-items:start;grid-column:1/-1;line-height:1.8}
.dz-ship-consent input{accent-color:var(--color-info-tint-50)}
.dz-ship-form .dzadmin-button{justify-self:start}
.dz-ship-package-summary{display:grid;gap:12px;padding:16px;border:1px solid var(--dz-panel-border);border-radius:12px;background:var(--dz-panel-background);box-shadow:var(--dz-panel-shadow)}
.dz-ship-package-metrics,.dz-ship-package-line{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.dz-ship-package-line{padding:10px 0;border-top:1px solid var(--color-border);font-size:13px}
@media(max-width:650px){.dz-ship-form{grid-template-columns:1fr}}
</style>
