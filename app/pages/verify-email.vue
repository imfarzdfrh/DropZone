<script setup lang="ts">
const { locale } = useLocale()
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en
const account = useAccount()
const api = useCommerceApi()
const status = ref<'checking' | 'success' | 'failed'>('checking')
useSeoMeta({ title: 'Verify email | DropZone', robots: 'noindex,nofollow' })
onMounted(async () => {
  const token = new URLSearchParams(location.hash.replace(/^#/, '')).get('token')
  history.replaceState(history.state, '', location.pathname + location.search)
  if (!account.isReal || !token) { status.value = 'failed'; return }
  try {
    await api.fetch(api.endpoint('/api/v1/customer/auth/verify/complete'), { method: 'POST', body: { token } })
    status.value = 'success'
    await account.refreshSession()
  } catch { status.value = 'failed' }
})
</script>
<template>
  <main class="auth-result">
    <section class="auth-result-card">
      <h1>{{ L('Email verification', 'تأیید ایمیل') }}</h1>
      <p v-if="status === 'checking'" role="status">{{ L('Checking your one-time link…', 'در حال بررسی لینک یک‌بارمصرف…') }}</p>
      <p v-else-if="status === 'success'" role="status">{{ L('Your email is now verified.', 'ایمیل شما تأیید شد.') }}</p>
      <p v-else role="alert">{{ L('This link is invalid or expired. Request a new one from your account.', 'لینک نامعتبر یا منقضی است. از حساب خود لینک جدید بخواهید.') }}</p>
      <NuxtLink to="/account">{{ L('Open account', 'مشاهده حساب') }}</NuxtLink>
    </section>
  </main>
</template>
<style scoped src="../assets/css/auth-result.css"></style>
<style scoped>
@reference "tailwindcss";

.auth-result { background:var(--color-background) }
a { @apply inline-block py-[12px] px-[18px]; background:var(--color-primary-tint-25); color:var(--color-primary-foreground); border-radius:10px; font-weight:800 }
</style>
