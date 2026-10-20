<script setup lang="ts">
import type { Product } from '~/types/product';
const {locale}=useLocale(), customer=useCustomer(), cart=useQuoteCart();
const fa=computed(()=>locale.value==='fa');
const L=(en:string,persian:string)=>fa.value?persian:en;
const {data:catalog,error:catalogError}=await useAsyncData<Product[]>('quote-public-products',()=> $fetch<Product[]>('/api/products'),{default:()=>[]});
const lines=computed(()=>Object.entries(cart.items.value).map(([id,quantity])=>{
 const product=(catalog.value||[]).find(p=>p.id===Number(id));
 return product?{...product,quantity}:null;
}).filter((p):p is Product&{quantity:number}=>Boolean(p)));
const currency=computed(()=>lines.value[0]?.currency||'IRR');
const mixed=computed(()=>new Set(lines.value.map(p=>p.currency)).size>1);
const unavailable=computed(()=>lines.value.some(p=>!p.stock || p.quantity>p.stock));
const subtotal=computed(()=>lines.value.reduce((sum,p)=>sum+p.price*p.quantity,0));
const submitting=ref(false),error=ref(''),createdId=ref('');
const money=(value:number,currencyCode:string)=> currencyCode+' '+value.toLocaleString('en-US',{maximumFractionDigits:currencyCode==='IRR'?0:2,minimumFractionDigits:currencyCode==='IRR'?0:2});
async function createQuote() {
 error.value='';
 if(!customer.user.value) {await navigateTo('/customer/login?next=/cart');return;}
 if(!lines.value.length || mixed.value || unavailable.value) {
   error.value=L('Please review product availability and currency first.','موجودی و واحد پول کالاها را بررسی کنید.');
   return;
 }
 submitting.value=true;
 try {
   const data=await $fetch<{id:string}>('/api/order-quotes',{method:'POST',body:{
     requestId:crypto.randomUUID(),
     items:lines.value.map(p=>({productId:p.id,quantity:p.quantity})),
   }});
   createdId.value=data.id;cart.clear();
 } catch(e:unknown) {
   const fault=e as {statusCode?:number;data?:{statusMessage?:string}};
   if(fault.statusCode===401){await navigateTo('/customer/login?next=/cart');return;}
   error.value=fault.data?.statusMessage || L('Could not save quote. Please try again.','ذخیره پیش‌فاکتور ناموفق بود. دوباره تلاش کنید.');
 } finally {submitting.value=false;}
}
</script>
<template>
<section class="dz-real-cart" :dir="fa?'rtl':'ltr'">
 <div class="dz-real-cart-head">
   <span>DROPZONE / CHECKOUT FOUNDATION</span>
   <h1>{{ L('Your shopping cart','سبد خرید شما') }}</h1>
   <p>{{ L('Products are read from our server. A quote is not a paid order.','محصولات از سرور خوانده می‌شوند. پیش‌فاکتور به معنی سفارش پرداخت‌شده نیست.') }}</p>
 </div>
 <div v-if="createdId" class="dz-real-cart-success" role="status">
   <h2>{{ L('Quote saved','پیش‌فاکتور ذخیره شد') }}</h2>
   <p>{{ L('No payment was taken and stock was not reserved.','هیچ پرداختی دریافت نشده و موجودی رزرو نشده است.') }}</p>
   <NuxtLink to="/customer/quotes">{{ L('View my quotes','مشاهده پیش‌فاکتورها') }} ↗</NuxtLink>
 </div>
 <p v-else-if="catalogError" role="alert" class="dz-real-cart-error">{{ L('Products could not be loaded. Try again.','بارگذاری محصولات ناموفق بود.') }}</p>
 <div v-else-if="lines.length" class="dz-real-cart-layout">
  <div class="dz-real-cart-items">
    <article v-for="product in lines" :key="product.id" class="dz-real-cart-item">
      <img :src="product.image" :alt="fa?product.nameFa||product.name:product.name" width="130" height="110" loading="lazy">
      <div class="dz-real-cart-item-content">
        <NuxtLink :to="(fa?'/fa':'')+'/product/'+product.slug"><h2>{{ fa?product.nameFa||product.name:product.name }}</h2></NuxtLink>
        <p>{{ money(product.price,product.currency||'IRR') }}</p>
        <p v-if="!product.stock || product.quantity>product.stock" class="dz-real-cart-error">{{ L('Insufficient stock','موجودی کافی نیست') }}</p>
        <div class="dz-real-cart-quantity">
          <button type="button" :aria-label="L('Decrease','کاهش تعداد')" @click="cart.set(product.id,product.quantity-1)">−</button>
          <span>{{ product.quantity }}</span>
          <button type="button" :aria-label="L('Increase','افزایش تعداد')" :disabled="product.quantity>=10" @click="cart.set(product.id,product.quantity+1)">+</button>
          <button type="button" @click="cart.set(product.id,0)">{{ L('Remove','حذف') }}</button>
        </div>
      </div>
    </article>
  </div>
  <aside class="dz-real-cart-summary">
    <h2>{{ L('Quote summary','خلاصه پیش‌فاکتور') }}</h2>
    <p>{{ L('Items','تعداد کالا') }}: <strong>{{ cart.count.value }}</strong></p>
    <p>{{ L('Subtotal','جمع کالا') }}: <strong>{{ mixed?L('Mixed currencies','ارزهای مختلف'):money(subtotal,currency) }}</strong></p>
    <p>{{ L('Shipping, tax and final payment will be calculated at checkout after launch.','ارسال، مالیات و پرداخت نهایی بعد از راه‌اندازی خرید محاسبه خواهد شد.') }}</p>
    <p v-if="error" role="alert" class="dz-real-cart-error">{{ error }}</p>
    <button type="button" :disabled="submitting || mixed || unavailable" @click="createQuote">{{ submitting?L('Saving...','در حال ذخیره...'):L('Save unpaid quote','ذخیره پیش‌فاکتور بدون پرداخت') }}</button>
    <small>{{ L('No card is charged. No order or inventory reservation is created.','وجهی دریافت نمی‌شود و سفارش یا رزرو موجودی ایجاد نمی‌شود.') }}</small>
  </aside>
 </div>
 <div v-else class="dz-real-cart-empty">
   <h2>{{ L('Your cart is empty','سبد خرید خالی است') }}</h2>
   <NuxtLink to="/shop">{{ L('Browse products','مشاهده محصولات') }} ↗</NuxtLink>
 </div>
</section>
</template>
<style scoped>
.dz-real-cart{max-width:1420px;margin:auto;padding:40px clamp(16px,3vw,48px) 90px;min-height:70vh;color:#f5f2ea}
.dz-real-cart-head span{color:#efb76f;font-weight:750;font-size:12px;letter-spacing:.13em}
.dz-real-cart-head h1{font-size:clamp(30px,4vw,46px);font-weight:800;margin:10px 0}
.dz-real-cart-head p,.dz-real-cart-summary>p,.dz-real-cart-success p{color:#b7c1d1;line-height:1.8}
.dz-real-cart-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,380px);gap:25px;align-items:start;margin-top:30px}
.dz-real-cart-items,.dz-real-cart-summary,.dz-real-cart-success,.dz-real-cart-empty{border:1px solid #3e4b5a;border-radius:15px;background:#18222f;padding:25px}
.dz-real-cart-item{display:flex;gap:20px;border-bottom:1px solid #344453;padding:15px 0}
.dz-real-cart-item:last-child{border-bottom:0}
.dz-real-cart-item img{width:130px;height:110px;object-fit:contain;border-radius:12px;background:#273544}
.dz-real-cart-item h2,.dz-real-cart-summary h2{font-size:20px;font-weight:750}
.dz-real-cart-item p{color:#f0bc7b}
.dz-real-cart-quantity{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px}
.dz-real-cart-quantity button{border:1px solid #58677b;border-radius:8px;padding:7px 12px;min-height:40px}
.dz-real-cart-summary{display:grid;gap:16px}
.dz-real-cart-summary>button{min-height:48px;border-radius:9px;background:#f4b561;color:#15171b;font-weight:800}
.dz-real-cart-summary>button:disabled{opacity:.5;cursor:not-allowed}
.dz-real-cart-summary>small{color:#aeb9c6;line-height:1.6}
.dz-real-cart-success,.dz-real-cart-empty{margin-top:28px}.dz-real-cart-success a,.dz-real-cart-empty a{color:#efb76f}
.dz-real-cart-error{color:#ffaea8!important}
@media(max-width:850px){.dz-real-cart-layout{grid-template-columns:1fr}}
@media(max-width:500px){.dz-real-cart-item img{width:90px;height:95px}.dz-real-cart-items,.dz-real-cart-summary{padding:14px}.dz-real-cart-item{gap:12px}}
</style>
