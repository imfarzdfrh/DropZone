<script setup lang="ts">
useSeoMeta({ title: 'Admin sign in | Dropzone', robots: 'noindex,nofollow' });
const email=ref(''),password=ref(''),busy=ref(false),error=ref('');
onMounted(async () => {
 try {
   const session=await $fetch<{authenticated:boolean}>('/api/admin/session');
   if (session.authenticated) await navigateTo('/admin/products');
 } catch { /* Login form still available */ }
});
async function login() {
 busy.value=true; error.value='';
 try {
   await $fetch('/api/admin/login',{method:'POST',body:{email:email.value,password:password.value}});
   password.value='';
   await navigateTo('/admin/products');
 } catch { error.value='ورود ناموفق بود. اطلاعات یا تنظیمات مدیر را بررسی کنید.'; }
 finally {busy.value=false;}
}
</script>
<template>
  <main class="admin-login" dir="rtl">
    <div class="admin-login-card">
      <NuxtLink to="/">← بازگشت به فروشگاه</NuxtLink>
      <span class="admin-eyebrow">DROPZONE / ADMIN</span>
      <h1>ورود به مدیریت فروشگاه</h1>
      <p>این بخش مخصوص مدیر فروشگاه است. اطلاعات حساب نمایشی سایت برای ورود به ادمین قابل استفاده نیست.</p>
      <form @submit.prevent="login">
        <label>ایمیل مدیر <input v-model.trim="email" type="email" autocomplete="username" required></label>
        <label>رمز عبور <input v-model="password" type="password" autocomplete="current-password" required></label>
        <p v-if="error" role="alert" class="admin-error">{{ error }}</p>
        <button :disabled="busy" type="submit">{{ busy ? 'در حال بررسی...' : 'ورود' }}</button>
      </form>
    </div>
  </main>
</template>
<style scoped>
.admin-login{min-height:100vh;display:grid;place-items:center;padding:24px;background:#0d1118;color:#f5f5f7;font-family:inherit}
.admin-login-card{width:min(100%,490px);padding:clamp(22px,5vw,40px);border:1px solid #384355;border-radius:16px;background:#192330}
.admin-login-card>a{color:#f4b45f}.admin-eyebrow{display:block;margin-top:26px;color:#e7a653;font-size:12px;font-weight:800;letter-spacing:.13em}
h1{font-size:30px;font-weight:800;margin:12px 0}p{color:#b1bac8;line-height:1.9}
form,label{display:grid;gap:9px}form{margin-top:25px;gap:18px}label{font-size:14px}
input{border:1px solid #4b586b;border-radius:8px;min-height:48px;padding:10px 14px;background:#111822;color:white;direction:ltr}
button{min-height:49px;border:0;border-radius:8px;background:#f0b05a;color:#171a1d;font-weight:800;cursor:pointer}
button:disabled{opacity:.55}.admin-error{color:#ff9e9e}
</style>
