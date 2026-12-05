<script setup lang="ts">
/** Nuxt renders this page when a route or page request cannot be recovered. */
const props = defineProps<{
  error: { statusCode?: number; statusMessage?: string }
}>()
const language = useCookie<'en' | 'fa'>('dropzone-locale')
const fa = computed(() => language.value === 'fa')
const isNotFound = computed(() => Number(props.error?.statusCode) === 404)
const statusCode = computed(() => isNotFound.value ? '404' : 'ERROR')
const L = (en: string, persian: string) => fa.value ? persian : en
useHead({
  title: 'DropZone · Page unavailable',
})
function goHome() {
  void clearError({ redirect: '/' })
}
function retry() {
  if (import.meta.client) window.location.reload()
}
</script>

<template>
  <main class="dz-error" :dir="fa ? 'rtl' : 'ltr'" :lang="fa ? 'fa' : 'en'">
    <div class="dz-error-glow" aria-hidden="true" />
    <section class="dz-error-card" aria-labelledby="dz-error-title">
      <a class="dz-error-brand" href="/" :aria-label="L('DropZone home', 'خانه دراپ‌زون')">
        <span>D</span> DROPZONE
      </a>
      <div class="dz-error-code" aria-hidden="true">{{ statusCode }}</div>
      <span class="dz-error-tag">{{ L('SIGNAL LOST', 'اتصال قطع شد') }}</span>
      <h1 id="dz-error-title">
        {{ isNotFound ? L('This page is off the map.', 'این صفحه پیدا نشد.') : L('Something went wrong.', 'مشکلی پیش اومده.') }}
      </h1>
      <p>
        {{ isNotFound
          ? L('The address may have changed. Find your way back to the store.', 'ممکنه آدرس این صفحه تغییر کرده باشه. از فروشگاه دوباره شروع کن.')
          : L('We could not display this page right now. Try reloading or return to the store.', 'الان نتونستیم صفحه رو نمایش بدیم. دوباره تلاش کن یا به فروشگاه برگرد.') }}
      </p>
      <div class="dz-error-actions">
        <button type="button" class="dz-error-primary" @click="goHome">{{ L('Return to store', 'بازگشت به فروشگاه') }}</button>
        <button v-if="!isNotFound" type="button" class="dz-error-secondary" @click="retry">{{ L('Try again', 'تلاش دوباره') }}</button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.dz-error { position:relative; isolation:isolate; display:grid; place-items:center; min-height:100vh; min-height:100dvh; padding:24px; overflow:hidden; font-family:inherit,system-ui,sans-serif; color:var(--color-foreground); background:var(--color-background); }
.dz-error-glow { position:absolute; inset:-35%; z-index:-1; background:radial-gradient(ellipse at 50% 40%,var(--color-info-shade-30) 0%,var(--color-surface) 28%,transparent 55%); pointer-events:none; }
.dz-error-card { width:min(100%,680px); padding:clamp(25px,5vw,56px); border:1px solid var(--color-info-shade-45); border-radius:24px; background:linear-gradient(135deg,var(--color-raised),var(--color-primary-foreground)); text-align:center; box-shadow:0 30px 85px color-mix(in srgb, var(--color-black) 46.67%, transparent); }
.dz-error-brand { display:inline-flex; align-items:center; gap:10px; color:var(--color-white); font-size:16px; font-weight:950; letter-spacing:.12em; text-decoration:none; }
.dz-error-brand span { display:grid; place-items:center; height:38px; width:38px; border-radius:11px; background:linear-gradient(135deg,var(--color-primary),var(--color-primary-tint-50)); color:var(--color-surface); font-size:23px; }
.dz-error-code { font-size:clamp(86px,17vw,144px); font-weight:950; line-height:1; letter-spacing:-.045em; margin:32px 0 5px; color:var(--color-primary-tint-50); text-shadow:0 0 60px color-mix(in srgb, var(--color-primary) 20%, transparent); }
.dz-error-tag { font-size:12px; font-weight:800; letter-spacing:.12em; color:var(--color-info-tint-50); }
.dz-error h1 { font-size:clamp(25px,4vw,39px); margin:16px 0; line-height:1.35; }
.dz-error p { color:var(--color-muted); line-height:1.85; margin:0 auto 28px; max-width:500px; }
.dz-error-actions { display:flex; flex-wrap:wrap; justify-content:center; gap:12px; }
.dz-error-primary,.dz-error-secondary { min-height:46px; padding:11px 23px; font-size:14px; font-weight:800; border-radius:10px; cursor:pointer; }
.dz-error-primary { border:0; background:var(--color-primary-tint-25); color:var(--color-surface); }
.dz-error-secondary { border:1px solid var(--color-info-shade-60); background:var(--color-raised); color:var(--color-foreground); }
.dz-error button:focus-visible,.dz-error a:focus-visible { outline:3px solid var(--color-primary-tint-75); outline-offset:4px; }
@media(max-width:420px) { .dz-error { padding:12px; }.dz-error-card { padding:28px 18px; }.dz-error-actions>* { width:100%; } }
</style>
