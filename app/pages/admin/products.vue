<script setup lang="ts">
import type { Product } from '~/types/product';
import { storeCategories } from '~/data/categories';

interface AdminProduct extends Product { sku: string | null; status:'draft'|'published'; priceMinor:number }
type Form = { id:number|null; slug:string; sku:string; nameEn:string; nameFa:string; summaryEn:string; summaryFa:string; descriptionEn:string; descriptionFa:string; category:string; subcategory:string; kind:'physical'|'digital'; imageUrl:string; currency:'IRR'|'USD'|'EUR'; priceMinor:number; stock:number; status:'draft'|'published' };
const blank=():Form=>({id:null,slug:'',sku:'',nameEn:'',nameFa:'',summaryEn:'',summaryFa:'',descriptionEn:'',descriptionFa:'',category:'computers',subcategory:'desktops',kind:'physical',imageUrl:'',currency:'IRR',priceMinor:0,stock:0,status:'draft'});
const form=ref<Form>(blank()), items=ref<AdminProduct[]>([]),busy=ref(false),error=ref(''),success=ref(''),authorized=ref(false),loading=ref(true);
const children=computed(() => storeCategories.find((c) => c.id===form.value.category)?.children || []);
useSeoMeta({title:'مدیریت محصولات | Dropzone',robots:'noindex,nofollow'});
async function refresh() { items.value=await $fetch<AdminProduct[]>('/api/admin/products'); }
onMounted(async () => {
 try {
   const state=await $fetch<{authenticated:boolean}>('/api/admin/session');
   if (!state.authenticated) { await navigateTo('/admin'); return; }
   authorized.value=true;
   await refresh();
 } catch { error.value='خطا در اتصال به پایگاه‌داده. DATABASE_URL و Migration را بررسی کنید.'; }
 finally { loading.value=false; }
});
function edit(item:AdminProduct) {
 form.value={id:item.id,slug:item.slug||'',sku:item.sku||'',nameEn:item.name,nameFa:item.nameFa||'',
 summaryEn:item.summary,summaryFa:item.summaryFa||'',descriptionEn:item.description||'',descriptionFa:item.descriptionFa||'',
 category:item.category,subcategory:item.subcategory,kind:item.kind,imageUrl:item.image,
 currency:item.currency||'IRR',priceMinor:item.priceMinor,stock:item.stock||0,status:item.status};
 error.value='';success.value='';
 window.scrollTo({top:0,behavior:'smooth'});
}
function reset() { form.value=blank();error.value='';success.value=''; }
function cleanSlug(value:string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
async function save() {
 busy.value=true;error.value='';success.value='';
 try {
   const data={...form.value,slug:cleanSlug(form.value.slug),sku:form.value.sku||null};
   if (data.id) await $fetch('/api/admin/products/'+data.id,{method:'PUT',body:data});
   else await $fetch('/api/admin/products',{method:'POST',body:data});
   await refresh();success.value='محصول ذخیره شد.';reset();success.value='محصول با موفقیت ذخیره شد.';
 } catch (e:unknown) {
   const fault=e as {data?:{statusMessage?:string}};
   error.value=fault.data?.statusMessage||'ذخیره محصول ناموفق بود.';
 } finally {busy.value=false;}
}
async function logout(){await $fetch('/api/admin/logout',{method:'POST'});await navigateTo('/admin');}
</script>
<template>
  <main class="dz-admin" dir="rtl">
    <div class="dz-admin-shell">
      <header class="dz-admin-top"><div><span>DROPZONE / BACK OFFICE</span><h1>مدیریت محصولات</h1><p>محصولات منتشرشده در API عمومی قابل مشاهده‌اند؛ پرداخت هنوز فعال نیست.</p></div><div class="dz-admin-tools"><NuxtLink to="/">فروشگاه ↗</NuxtLink><button type="button" @click="logout">خروج</button></div></header>
      <p v-if="loading">در حال بررسی نشست...</p>
      <template v-else-if="authorized">
        <div class="dz-admin-layout">
          <form class="dz-admin-form" @submit.prevent="save">
            <div class="dz-admin-title"><h2>{{ form.id ? 'ویرایش محصول' : 'محصول جدید' }}</h2><button type="button" @click="reset">فرم جدید</button></div>
            <div class="dz-admin-fields">
              <label>نام انگلیسی <input v-model="form.nameEn" maxlength="200" required></label>
              <label>نام فارسی <input v-model="form.nameFa" maxlength="200"></label>
              <label>آدرس محصول (slug) <input v-model="form.slug" :disabled="form.id !== null" dir="ltr" maxlength="120" placeholder="gaming-case-example" required></label>
              <label>SKU <input v-model="form.sku" dir="ltr" maxlength="80"></label>
              <label>دسته‌بندی <select v-model="form.category" @change="form.subcategory=''"><option v-for="c in storeCategories" :key="c.id" :value="c.id">{{ c.label }}</option></select></label>
              <label>زیر‌دسته <select v-model="form.subcategory"><option value="">انتخاب کنید</option><option v-for="c in children" :key="c.id" :value="c.id">{{ c.label }}</option></select></label>
              <label>نوع محصول <select v-model="form.kind"><option value="physical">فیزیکی</option><option value="digital">دیجیتال</option></select></label>
              <label>واحد پول <select v-model="form.currency"><option value="IRR">ریال (IRR)</option><option value="USD">دلار (USD)</option><option value="EUR">یورو (EUR)</option></select></label>
              <label>مبلغ در کوچک‌ترین واحد پول <input v-model.number="form.priceMinor" type="number" step="1" min="0" max="9000000000000"></label>
              <label>موجودی <input v-model.number="form.stock" type="number" step="1" min="0"></label>
              <label class="dz-admin-wide">آدرس تصویر HTTPS یا مسیر محلی /images/... <input v-model="form.imageUrl" dir="ltr" maxlength="2048"></label>
              <label class="dz-admin-wide">خلاصه انگلیسی <textarea v-model="form.summaryEn" rows="2" maxlength="2000"></textarea></label>
              <label class="dz-admin-wide">خلاصه فارسی <textarea v-model="form.summaryFa" rows="2" maxlength="2000"></textarea></label>
              <label class="dz-admin-wide">توضیحات انگلیسی <textarea v-model="form.descriptionEn" rows="4" maxlength="12000"></textarea></label>
              <label class="dz-admin-wide">توضیحات فارسی <textarea v-model="form.descriptionFa" rows="4" maxlength="12000"></textarea></label>
              <label>وضعیت <select v-model="form.status"><option value="draft">پیش‌نویس</option><option value="published">منتشرشده</option></select></label>
            </div>
            <p v-if="error" class="dz-admin-error" role="alert">{{ error }}</p>
            <p v-if="success" class="dz-admin-success" role="status">{{ success }}</p>
            <div class="dz-admin-actions"><button type="submit" :disabled="busy">{{ busy ? 'در حال ذخیره...' : 'ذخیره محصول' }}</button><span>انتشار نیازمند عنوان فارسی، خلاصه فارسی، تصویر و قیمت معتبر است.</span></div>
          </form>
          <aside class="dz-admin-list"><h2>محصولات <span>{{ items.length }}</span></h2><p v-if="!items.length">هنوز محصولی ثبت نشده.</p><button v-for="item in items" :key="item.id" type="button" class="dz-admin-item" @click="edit(item)"><img v-if="item.image" :src="item.image" alt="" loading="lazy"><span><strong>{{ item.nameFa || item.name }}</strong><small dir="ltr">{{ item.slug }}</small><small>{{ item.status === 'published' ? 'منتشر شده' : 'پیش‌نویس' }} · {{ item.stock }} موجودی</small></span></button></aside>
        </div>
      </template>
      <p v-else>برای ورود مجدد <NuxtLink to="/admin">اینجا کلیک کنید</NuxtLink>.</p>
    </div>
  </main>
</template>
<style scoped>
.dz-admin{background:#0e141b;min-height:100vh;color:#edf0f3}
.dz-admin-shell{max-width:1520px;margin:0 auto;padding:30px 22px 90px}
.dz-admin-top{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:26px}
.dz-admin-top span{font-size:12px;color:#ebb368;letter-spacing:.1em;font-weight:700}
.dz-admin-top h1{font-size:32px;font-weight:800;margin:8px 0}
.dz-admin-top p,.dz-admin-actions span{color:#a9b4c3;line-height:1.7}
.dz-admin-tools{display:flex;gap:12px;align-items:center}
.dz-admin-tools a{color:#ebb368}
.dz-admin button{cursor:pointer}
.dz-admin-tools button,.dz-admin-title button{padding:10px 16px;border:1px solid #3a4757;border-radius:7px}
.dz-admin-layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;align-items:start;gap:20px}
.dz-admin-form,.dz-admin-list{border:1px solid #364354;border-radius:15px;background:#18232f;padding:24px;min-width:0}
.dz-admin-title{display:flex;align-items:center;justify-content:space-between;margin-bottom:22px}
.dz-admin h2{font-size:21px;font-weight:750}
.dz-admin-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px}
.dz-admin-fields label{display:grid;gap:8px;font-size:13px;color:#d0d8e1}
.dz-admin-fields :is(input,select,textarea){width:100%;color:#f2f6f8;background:#101923;border:1px solid #48586a;border-radius:8px;min-height:47px;padding:10px 12px;font:inherit}
.dz-admin-fields textarea{resize:vertical;min-height:70px}
.dz-admin-wide{grid-column:1/-1}
.dz-admin-actions{display:flex;align-items:center;gap:18px;margin-top:25px}
.dz-admin-actions button{border:0;background:#f2b25d;color:#15191d;min-height:48px;padding:10px 24px;border-radius:8px;font-weight:800;flex:none}
.dz-admin-actions button:disabled{opacity:.5}
.dz-admin-actions span{font-size:12px}
.dz-admin-error{color:#ff9e9e}.dz-admin-success{color:#8fe4bc}
.dz-admin-list h2{display:flex;justify-content:space-between;margin-bottom:20px}
.dz-admin-list h2 span{color:#f2b25d}
.dz-admin-item{width:100%;display:flex;gap:12px;padding:13px 0;text-align:right;border-bottom:1px solid #334150}
.dz-admin-item img{width:65px;height:65px;object-fit:contain;border-radius:7px;background:#29394b}
.dz-admin-item span{display:grid;gap:4px;min-width:0}
.dz-admin-item strong{font-size:14px}.dz-admin-item small{color:#aab7c4;overflow-wrap:anywhere}
@media(max-width:950px){.dz-admin-layout{grid-template-columns:1fr}.dz-admin-top{align-items:start}}
@media(max-width:560px){.dz-admin-fields{grid-template-columns:1fr}.dz-admin-top,.dz-admin-actions{flex-direction:column;align-items:stretch}.dz-admin-shell{padding:18px 12px}.dz-admin-form,.dz-admin-list{padding:17px}}
</style>
