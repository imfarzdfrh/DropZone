<script setup lang="ts">
const props=defineProps<{mode:'login'|'register'}>();
const {locale}=useLocale();
const fa=computed(()=>locale.value==='fa');
const L=(en:string,persian:string)=>fa.value?persian:en;
const email=ref(''),password=ref(''),displayName=ref(''),busy=ref(false),error=ref('');
const customer=useCustomer();
useSeoMeta({title:()=>props.mode==='login'?'Customer login | Dropzone':'Create customer account | Dropzone',robots:'noindex,nofollow'});
async function submit(){
 busy.value=true;error.value='';
 try {
   if(props.mode==='register') await customer.register(email.value,password.value,displayName.value);
   else await customer.login(email.value,password.value);
   const target=String(useRoute().query.next||'');
   await navigateTo(target.startsWith('/') && !target.startsWith('//') ? target : '/cart');
 } catch(e:unknown) {
   const fault=e as {statusCode?:number;data?:{statusMessage?:string}};
   error.value=fault.statusCode===503 ? L('Registration is not available yet.','ثبت‌نام هنوز فعال نشده است.') :
     fault.statusCode===409 ? L('An account with this email already exists.','این ایمیل قبلاً ثبت شده است.') :
     fault.statusCode===429 ? L('Too many attempts. Try later.','تلاش بیش از حد. بعداً امتحان کنید.') :
     L('Could not complete authentication. Check your details.','ورود یا ثبت‌نام ناموفق بود؛ اطلاعات را بررسی کنید.');
 } finally {busy.value=false;}
}
</script>
<template>
 <div class="dz-customer-page" :dir="fa?'rtl':'ltr'">
  <SiteHeader />
  <main class="dz-customer-panel">
   <NuxtLink to="/shop" class="dz-customer-back">← {{ L('Back to shop','بازگشت به فروشگاه') }}</NuxtLink>
   <span class="dz-customer-overline">DROPZONE // ACCOUNT</span>
   <h1>{{ mode==='login'?L('Customer sign in','ورود مشتریان'):L('Create an account','ثبت‌نام مشتریان') }}</h1>
   <p>{{ L('Your account and quotes are saved securely on the server. Payments are not active yet.','حساب و پیش‌فاکتورها در سرور ذخیره می‌شوند. پرداخت آنلاین هنوز فعال نیست.') }}</p>
   <form @submit.prevent="submit">
    <label v-if="mode==='register'">{{ L('Display name','نام نمایشی') }}<input v-model.trim="displayName" required maxlength="100" autocomplete="name"></label>
    <label>{{ L('Email','ایمیل') }}<input v-model.trim="email" required type="email" autocomplete="username" dir="ltr" maxlength="254"></label>
    <label>{{ L('Password','رمز عبور') }}<input v-model="password" required type="password" :minlength="mode==='register'?12:1" maxlength="256" :autocomplete="mode==='register'?'new-password':'current-password'" dir="ltr"></label>
    <p v-if="error" role="alert" class="dz-customer-error">{{ error }}</p>
    <button type="submit" :disabled="busy">{{ busy?L('Working...','در حال بررسی...'):mode==='login'?L('Sign in','ورود'):L('Create account','ایجاد حساب') }}</button>
   </form>
   <p class="dz-customer-switch">
    <NuxtLink v-if="mode==='login'" to="/customer/register">{{ L('New customer? Create an account','حساب نداری؟ ثبت‌نام کن') }}</NuxtLink>
    <NuxtLink v-else to="/customer/login">{{ L('Already registered? Sign in','قبلاً ثبت‌نام کردی؟ وارد شو') }}</NuxtLink>
   </p>
  </main>
  <SiteFooter />
 </div>
</template>
<style scoped>
.dz-customer-page{min-height:100vh;background:#0c131b;color:#f0f2f6}
.dz-customer-panel{width:min(92%,560px);margin:42px auto 100px;padding:36px;border:1px solid #364657;border-radius:17px;background:linear-gradient(160deg,#1e2937,#121c29)}
.dz-customer-back,.dz-customer-switch a{color:#f3b56a}.dz-customer-overline{display:block;margin:25px 0 10px;color:#e2ab67;font-size:12px;letter-spacing:.12em}
h1{font-size:clamp(26px,4vw,38px);font-weight:800}p{color:#b6c1d1;line-height:1.9;margin:12px 0 20px}
form,label{display:grid;gap:8px}form{gap:17px}
input{border:1px solid #536277;background:#101823;color:white;min-height:48px;padding:12px;border-radius:8px}
button{background:#f1af59;border:0;min-height:50px;border-radius:8px;color:#151922;font-weight:800;cursor:pointer}
button:disabled{opacity:.65}.dz-customer-error{color:#ffa9a9}
@media(max-width:600px){.dz-customer-panel{padding:22px;width:94%;margin-top:26px}}
</style>
