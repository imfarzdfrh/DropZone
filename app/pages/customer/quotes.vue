<script setup lang="ts">
const {locale}=useLocale(),customer=useCustomer();
const L=(en:string,fa:string)=>locale.value==='fa'?fa:en;
interface Quote {id:string;currency:string;subtotal_minor:string;status:string;created_at:string;expires_at:string;
 lines:Array<{productId:number;nameEn:string;nameFa:string;quantity:number;unitMinor:string}>}
useSeoMeta({title:'My quotes | Dropzone',robots:'noindex,nofollow'});
const requestFetch=useRequestFetch();
const {data:quotes,error,refresh}=await useAsyncData<Quote[]>('customer-quotes',async()=>{
 try {return await requestFetch<Quote[]>('/api/order-quotes');}
 catch(e:unknown){
   const fault=e as {statusCode?:number};
   if(fault.statusCode===401) return [];
   throw e;
 }
},{default:()=>[]});
const money=(minor:string,currency:string)=>{
 const amount=Number(minor)/(currency==='IRR'?1:100);
 return currency+' '+amount.toLocaleString('en-US',{maximumFractionDigits:currency==='IRR'?0:2});
};
onMounted(async()=>{await customer.refresh();if(customer.user.value) await refresh();});
</script>
<template>
<div class="storefront dz-store"><SiteHeader />
 <main class="dz-quotes" :dir="locale==='fa'?'rtl':'ltr'">
  <NuxtLink to="/shop">{{ L('← Back to shop','← بازگشت به فروشگاه') }}</NuxtLink>
  <h1>{{ L('My saved quotes','پیش‌فاکتورهای من') }}</h1>
  <p>{{ L('Quotes are not paid orders and do not reserve stock. Prices may change.','پیش‌فاکتور، سفارش پرداخت‌شده یا رزرو موجودی نیست و قیمت‌ها ممکن است تغییر کنند.') }}</p>
  <p v-if="error" role="alert">{{ L('Could not load quotes.','بارگذاری پیش‌فاکتورها ناموفق بود.') }}</p>
  <div v-if="!customer.user.value && customer.ready.value"><NuxtLink to="/customer/login?next=/customer/quotes">{{ L('Sign in to view your quotes','برای مشاهده پیش‌فاکتورها وارد شوید') }}</NuxtLink></div>
  <div v-else-if="quotes?.length" class="dz-quotes-grid">
   <article v-for="quote in quotes" :key="quote.id">
    <div class="dz-quotes-row"><strong>{{ L('Unpaid quote','پیش‌فاکتور بدون پرداخت') }}</strong><small>{{ new Date(quote.created_at).toLocaleDateString(locale==='fa'?'fa-IR':'en-US') }}</small></div>
    <p class="dz-quotes-id">{{ quote.id }}</p>
    <div v-for="item in quote.lines" :key="item.productId" class="dz-quotes-row">
      <span>{{ locale==='fa'?item.nameFa||item.nameEn:item.nameEn }} × {{ item.quantity }}</span>
      <span>{{ money(item.unitMinor,quote.currency) }}</span>
    </div>
    <div class="dz-quotes-row dz-quotes-total"><strong>{{ L('Estimated subtotal','جمع تقریبی') }}</strong><strong>{{ money(quote.subtotal_minor,quote.currency) }}</strong></div>
   </article>
  </div>
  <div v-else-if="customer.user.value">{{ L('No quotes yet.','هنوز پیش‌فاکتوری ذخیره نکرده‌اید.') }}</div>
 </main><SiteFooter /></div>
</template>
<style scoped>
.dz-quotes{max-width:1140px;margin:auto;min-height:70vh;padding:38px 24px 80px;color:#eaeef2}
.dz-quotes>a,.dz-quotes a{color:#f0b76c}
.dz-quotes h1{font-size:36px;font-weight:850;margin-top:22px}
.dz-quotes>p{line-height:1.8;color:#b3c0d0}
.dz-quotes-grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));margin-top:30px}
.dz-quotes article{padding:23px;border-radius:15px;border:1px solid #3b4a5b;background:#182431}
.dz-quotes-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0;font-size:14px}
.dz-quotes-row small{color:#aeb8c7}.dz-quotes-id{word-break:break-all;font-size:11px;color:#92a1b5}
.dz-quotes-total{border-top:1px solid #465365;padding-top:16px;color:#eeb36b}
</style>
