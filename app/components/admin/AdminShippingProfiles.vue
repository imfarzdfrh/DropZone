<script setup lang="ts">
const props = defineProps<{productId: string}>()
const api = useCommerceApi()
interface RowData {
  variant_id: string
  sku: string
  title: string
  weight_grams: number | null
  length_mm: number | null
  width_mm: number | null
  height_mm: number | null
  fragile: boolean | null
  verification_reference: string | null
  revision: number | null
  verified_at: string | null
}
const rows = ref<RowData[]>([])
const chosen = ref<RowData|null>(null)
const busy = ref(false)
const loading = ref(false)
const error = ref('')
const success = ref('')
const form = reactive({
  weight_grams: 0,length_mm: 0,width_mm: 0,height_mm: 0,
  fragile: false,verification_reference:'',expected_revision:null as number|null,
})
const valid = computed(()=>[form.weight_grams,form.length_mm,form.width_mm,form.height_mm].every(Number.isSafeInteger) &&
  form.weight_grams>=1&&form.weight_grams<=100000 &&
  form.length_mm>=10&&form.length_mm<=3000&&
  form.width_mm>=10&&form.width_mm<=3000&&
  form.height_mm>=10&&form.height_mm<=3000 &&
  form.verification_reference.trim().length>=5 &&
  form.verification_reference.trim().length<=200)
function select(row:RowData){
  chosen.value=row
  form.weight_grams=row.weight_grams??0
  form.length_mm=row.length_mm??0
  form.width_mm=row.width_mm??0
  form.height_mm=row.height_mm??0
  form.fragile=row.fragile??false
  form.verification_reference=row.verification_reference||''
  form.expected_revision=row.revision
  error.value=''
  success.value=''
}
async function load(){
  if(loading.value)return false
  loading.value=true
  error.value=''
  try{
    const result=await api.fetch<{data:RowData[]}>(
      api.endpoint('/api/v1/admin/products/'+props.productId+'/shipping-profiles'))
    rows.value=result.data
    if(chosen.value){
      const updated=rows.value.find(row=>row.variant_id===chosen.value?.variant_id)
      if(updated)select(updated)
      else chosen.value=null
    }
    return true
  }catch{
    rows.value=[]
    chosen.value=null
    error.value='ابعاد بسته‌بندی دریافت نشد؛ Migration 013 و فعال‌سازی مربوط به آن را بررسی کن.'
    return false
  }finally{loading.value=false}
}
async function save(){
  if(!chosen.value||!valid.value||busy.value||loading.value)return
  if(!window.confirm('وزن و ابعاد بسته را از روی بسته‌بندی واقعی بررسی کرده‌ای؟'))return
  busy.value=true
  error.value=''
  success.value=''
  try{
    await api.fetch(api.endpoint('/api/v1/admin/products/'+props.productId+'/shipping-profiles'),{
      method:'PUT',
      body:{variant_id:chosen.value.variant_id,...form,
        verification_reference:form.verification_reference.trim()},
    })
    if(!await load()){
      error.value='اطلاعات ذخیره شد اما دریافت نسخه جدید ناموفق بود. قبل از ویرایش دوباره تازه‌سازی کن.'
      return
    }
    success.value='اطلاعات بسته و سابقه بازبینی ثبت شد. پیشنهادهای ارسال قبلی ممکن است نامعتبر شوند.'
  }catch(err:unknown){
    const failure=err as {data?:{statusMessage?:string}}
    error.value=failure.data?.statusMessage||'ذخیره اطلاعات بسته ممکن نشد؛ داده‌ها را تازه‌سازی کن.'
  }finally{busy.value=false}
}
onMounted(()=>{void load()})
</script>

<template>
  <section class="dzadmin-card dz-shipping-profiles">
    <div>
      <p class="dzadmin-kicker">FULFILLMENT / SKU PACKAGE DATA</p>
      <h2>وزن و ابعاد بسته‌بندی مدل‌ها</h2>
      <p class="dzadmin-description">
        برای استعلام نرخ واقعی حمل، وزن بسته و ابعاد بسته آماده ارسال باید ثبت بشه؛
        این داده‌ها فقط بعد از اندازه‌گیری واقعی تأیید بشن.
      </p>
    </div>
    <p v-if="error" class="dzadmin-notice" role="alert">{{ error }}</p>
    <p v-if="success" class="dzadmin-success" role="status">{{ success }}</p>
    <Button v-if="!chosen" class="dzadmin-button" variant="secondary" size="sm" type="button" :disabled="busy||loading" @click="load">تازه‌سازی مدل‌ها</Button>
    <p v-if="loading" role="status">در حال دریافت اطلاعات بسته‌بندی…</p>
    <div v-else class="dz-packages">
      <button v-for="row in rows" :key="row.variant_id" type="button"
        class="dz-package-model" :class="{chosen:chosen?.variant_id===row.variant_id}"
         :disabled="busy||loading" :aria-pressed="chosen?.variant_id===row.variant_id"
        @click="select(row)">
        <strong>{{ row.sku }}</strong>
        <span>{{ row.title }}</span>
        <small>{{ row.revision ? 'اندازه‌گیری ثبت‌شده (نسخه '+row.revision+')' : 'وزن و ابعاد ثبت نشده' }}</small>
      </button>
    </div>
    <form v-if="chosen" class="dz-package-form" @submit.prevent="save">
      <h3>بسته‌بندی مدل {{ chosen.sku }}</h3>
      <div class="dz-package-grid">
        <label>وزن بسته (گرم)
          <input v-model.number="form.weight_grams" type="number" min="1" max="100000" required>
        </label>
        <label>طول بسته (میلی‌متر)
          <input v-model.number="form.length_mm" type="number" min="10" max="3000" required>
        </label>
        <label>عرض بسته (میلی‌متر)
          <input v-model.number="form.width_mm" type="number" min="10" max="3000" required>
        </label>
        <label>ارتفاع بسته (میلی‌متر)
          <input v-model.number="form.height_mm" type="number" min="10" max="3000" required>
        </label>
        <label class="dz-package-wide">مرجع تأیید اطلاعات (مثلاً سند تأمین‌کننده یا اندازه‌گیری انبار)
          <input v-model.trim="form.verification_reference" maxlength="200" required>
        </label>
        <label class="dz-package-check">
          <input v-model="form.fragile" type="checkbox"> کالا یا بسته شکستنی است
        </label>
      </div>
      <div class="dzadmin-actions">
        <Button class="dzadmin-button" variant="primary" size="sm" type="submit" :disabled="busy||loading||!valid">
          {{ busy ? 'در حال ذخیره…' : 'ثبت وزن و ابعاد تأییدشده' }}
        </Button>
        <Button class="dzadmin-button" variant="secondary" size="sm" type="button" :disabled="busy||loading" @click="load">تازه‌سازی</Button>
      </div>
    </form>
    <p class="dzadmin-note">
      این اطلاعات برای آماده‌سازی اتصال شرکت حمل است؛ هیچ نرخ خودکار، سفارش یا پرداختی فعال نمی‌شود.
      تغییر ابعاد، اعتبار استعلام دستی قبلی را نیز در حالت کنترل بسته‌بندی از بین می‌برد.
    </p>
  </section>
</template>

<style scoped>
.dz-shipping-profiles{display:grid;gap:18px}
.dz-shipping-profiles h2{font-size:20px;margin:6px 0}
.dz-packages{display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:12px}
.dz-package-model{display:grid;text-align:start;gap:6px;border:1px solid var(--dz-panel-border);
  background:var(--color-surface);color:var(--color-foreground);border-radius:12px;padding:14px;cursor:pointer;box-shadow:var(--dz-panel-shadow)}
.dz-package-model.chosen{border-color:var(--dz-panel-border);background:var(--color-primary-shade-30)}
.dz-package-model strong{font-size:13px}
.dz-package-model span,.dz-package-model small{font-size:12px;color:var(--color-muted)}
.dz-package-form{display:grid;gap:18px;padding:18px;border:1px solid var(--dz-panel-border);border-radius:14px;background:var(--dz-panel-background);box-shadow:var(--dz-panel-shadow)}
.dz-package-form h3{font-size:16px}
.dz-package-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}
.dz-package-grid label{display:grid;gap:8px;font-size:12px;color:var(--color-foreground)}
.dz-package-grid input:not([type=checkbox]){min-width:0;border:1px solid var(--color-border);border-radius:10px;
  padding:12px;background:var(--color-background);color:var(--color-foreground)}
.dz-package-wide{grid-column:1/-1}
.dz-package-grid .dz-package-check{grid-column:1/-1;display:flex;align-items:center;gap:9px}
.dz-package-check input{accent-color:var(--color-primary)}
@media(max-width:570px){.dz-package-grid{grid-template-columns:1fr}}
</style>
