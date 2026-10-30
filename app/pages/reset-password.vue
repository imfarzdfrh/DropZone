<script setup lang="ts">
const { locale } = useLocale()
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en
const account = useAccount()
const api = useCommerceApi()
const token = ref('')
const password = ref('')
const confirm = ref('')
const pending = ref(false)
const done = ref(false)
const status = ref('')
useSeoMeta({ title: 'New password | DropZone', robots: 'noindex,nofollow' })
onMounted(() => {
  token.value = new URLSearchParams(location.hash.replace(/^#/, '')).get('token') || ''
  history.replaceState(history.state, '', location.pathname + location.search)
})
async function save() {
  if (!account.isReal || pending.value) return
  status.value = ''
  if (password.value.length < 12 || password.value !== confirm.value) {
    status.value = L('Passwords must match and be at least 12 characters.', 'رمزها باید برابر و حداقل ۱۲ کاراکتر باشند.')
    return
  }
  pending.value = true
  try {
    await api.fetch(api.endpoint('/api/v1/customer/auth/reset/complete'), {
      method: 'POST', body: { token: token.value, password: password.value },
    })
    password.value = ''; confirm.value = ''; token.value = ''
    done.value = true
    await account.refreshSession()
  } catch {
    status.value = L('Your link is invalid, expired or temporarily unavailable.', 'لینک نامعتبر یا منقضی است، یا سرویس در دسترس نیست.')
  } finally { pending.value = false }
}
</script>
<template>
  <main class="auth-result">
    <section class="auth-result-card">
      <h1>{{ L('Choose a new password', 'انتخاب رمز عبور جدید') }}</h1>
      <p v-if="done" role="status">{{ L('Password changed. All previous sessions were signed out.', 'رمز تغییر کرد و تمام نشست‌های قبلی خارج شدند.') }}</p>
      <p v-else-if="!account.isReal" role="status">{{ L('Real accounts are not enabled.', 'حساب واقعی فعال نیست.') }}</p>
      <form v-else @submit.prevent="save">
        <label for="new-password">{{ L('New password', 'رمز جدید') }}</label>
        <input id="new-password" v-model="password" type="password" autocomplete="new-password" required minlength="12" maxlength="128">
        <label for="confirm-password">{{ L('Confirm new password', 'تکرار رمز جدید') }}</label>
        <input id="confirm-password" v-model="confirm" type="password" autocomplete="new-password" required minlength="12" maxlength="128">
        <button type="submit" :disabled="pending || !token">{{ L('Update password', 'ثبت رمز جدید') }}</button>
      </form>
      <p v-if="status" role="alert">{{ status }}</p>
      <NuxtLink to="/login">{{ L('Return to sign in', 'بازگشت به ورود') }}</NuxtLink>
    </section>
  </main>
</template>
<style scoped>
.auth-result { min-height:100vh; display:grid; place-items:center; background:radial-gradient(circle at 15% 0%,#44226b77,transparent 48%),#0e121e; color:#eff3fb; padding:20px }
.auth-result-card { width:min(100%,460px); padding:32px; background:#1a2134; border:1px solid #ffffff2b; border-radius:16px }
h1 { font-size:26px; font-weight:800; margin:0 0 18px } p { color:#c7cddd; line-height:1.8; margin-bottom:24px }
form { display:grid; gap:10px; margin:24px 0 } input { padding:12px; border:1px solid #647188; border-radius:9px; background:#0d1322; color:white; direction:ltr }
button { padding:12px; background:#f9a76f; color:#141624; border:0; border-radius:9px; font-weight:800 } button:disabled { opacity:.6 }
a { color:#ffbe87 }
</style>
