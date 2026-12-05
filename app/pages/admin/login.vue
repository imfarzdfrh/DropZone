<script setup lang="ts">
import '~/assets/css/dropzone-admin.css'
const api = useCommerceApi()

definePageMeta({ layout: false })
useHead({ title: 'ورود مدیریت | DROPZONE', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')
const route = useRoute()

async function login() {
  error.value = ''
  loading.value = true
  try {
    await api.fetch(api.endpoint('/api/v1/admin/auth/login'), {
      method: 'POST', body: { email: email.value, password: password.value },
    })
    const redirect = typeof route.query.redirect === 'string' && /^\/admin(?:\/|$)/.test(route.query.redirect) && !route.query.redirect.startsWith('//')
      ? route.query.redirect : '/admin'
    await navigateTo(redirect)
  } catch (err: unknown) {
    const failure = err as { statusCode?: number; response?: { status?: number } }
    if (failure?.statusCode === 429 || failure?.response?.status === 429) error.value = 'تلاش‌های ورود زیاد بوده؛ بعداً دوباره امتحان کنید.'
    else error.value = 'ایمیل یا رمز عبور مدیر صحیح نیست یا سرویس در دسترس نیست.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="dzadmin-login">
    <section class="dzadmin-login-panel" aria-labelledby="login-title">
      <NuxtLink class="dzadmin-logo" to="/">
        <span class="dzadmin-mark">D</span>
        <span>DROPZONE <small>ADMIN ACCESS</small></span>
      </NuxtLink>
      <h1 id="login-title">ورود به پنل مدیریت</h1>
      <p>مدیریت محصولات، قیمت‌گذاری، موجودی و دسته‌بندی‌ها در یک فضای اختصاصی و امن.</p>
      <form class="dzadmin-stack" @submit.prevent="login">
        <div class="dzadmin-field">
          <label for="admin-email">ایمیل مدیر</label>
          <input id="admin-email" v-model.trim="email" type="email" dir="ltr" autocomplete="username" required placeholder="admin@example.com">
        </div>
        <div class="dzadmin-field">
          <label for="admin-password">رمز عبور</label>
          <input id="admin-password" v-model="password" type="password" dir="ltr" autocomplete="current-password" minlength="12" required placeholder="••••••••••••">
        </div>
        <div v-if="error" role="alert" class="dzadmin-notice">{{ error }}</div>
        <Button class="dzadmin-button" variant="primary" size="sm" type="submit" :disabled="loading">{{ loading ? 'در حال بررسی...' : 'ورود به کنترل سنتر ←' }}</Button>
      </form>
      <p class="dzadmin-note" style="margin:22px 0 0">ورود این بخش مستقل از حساب‌های آزمایشی فروشگاه است.</p>
    </section>
  </div>
</template>
