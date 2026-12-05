<script setup lang="ts">
const { locale } = useLocale()
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en
const account = useAccount()
const api = useCommerceApi()
const email = ref('')
const pending = ref(false)
const status = ref('')
const complete = ref(false)
useSeoMeta({ title: 'Forgot password | DropZone', robots: 'noindex,nofollow' })
async function send() {
  if (!account.isReal || pending.value) return
  pending.value = true
  status.value = ''
  try {
    await api.fetch(api.endpoint('/api/v1/customer/auth/reset/request'), {
      method: 'POST', body: { email: email.value },
    })
    complete.value = true
  } catch {
    status.value = L('Password recovery is not configured or available right now.', 'بازیابی رمز در حال حاضر در دسترس نیست.')
  } finally { pending.value = false }
}
</script>
<template>
  <main class="auth-action-page">
    <section class="auth-action-card">
      <NuxtLink to="/login" class="auth-action-back">{{ L('← Back to sign in', 'بازگشت به ورود ←') }}</NuxtLink>
      <h1>{{ L('Reset your password', 'بازیابی رمز عبور') }}</h1>
      <p>{{ L('We will email a one-time recovery link if this address has an account.', 'اگر این ایمیل حساب داشته باشد، لینک بازیابی یک‌بارمصرف ارسال می‌شود.') }}</p>
      <p v-if="!account.isReal" role="status">{{ L('Real accounts are not enabled yet.', 'حساب واقعی هنوز فعال نشده است.') }}</p>
      <p v-else-if="complete" role="status">{{ L('If an account exists, check its inbox for a link.', 'اگر حسابی با این ایمیل وجود دارد، صندوق ورودی را بررسی کنید.') }}</p>
      <form v-else @submit.prevent="send">
        <label for="recovery-email">{{ L('Email address', 'ایمیل') }}</label>
        <input id="recovery-email" v-model.trim="email" type="email" autocomplete="email" required maxlength="254">
        <Button type="submit" variant="primary" block :loading="pending">{{ pending ? L('Sending…', 'در حال ارسال…') : L('Request recovery link', 'دریافت لینک بازیابی') }}</Button>
      </form>
      <p v-if="status" role="alert">{{ status }}</p>
    </section>
  </main>
</template>
<style scoped>
@reference "tailwindcss";

.auth-action-page { @apply min-h-screen grid place-items-center py-[30px] px-[16px]; background:radial-gradient(ellipse at 20% 10%,color-mix(in srgb, var(--color-primary-shade-15) 33.33%, transparent),transparent 55%),var(--color-background); color:var(--color-foreground) }
.auth-action-card { width:min(100%,440px); padding:clamp(24px,5vw,38px); border:1px solid color-mix(in srgb, var(--color-white) 16.86%, transparent); border-radius:20px; background:color-mix(in srgb, var(--color-primary-foreground) 90.98%, transparent); box-shadow:0 22px 65px color-mix(in srgb, var(--color-black) 40%, transparent) }
.auth-action-card h1 { font-size:clamp(23px,3vw,30px); @apply font-extrabold m-[22px_0_12px]; }
.auth-action-card p { color:var(--color-muted); line-height:1.8; margin:12px 0 }
.auth-action-back { color:var(--color-primary-tint-25) }
.auth-action-card form { @apply grid gap-[12px] mt-[22px]; }
.auth-action-card input { @apply w-full text-white; background:var(--color-background); border:1px solid var(--color-info-shade-45); border-radius:10px; padding:13px; direction:ltr }
</style>
