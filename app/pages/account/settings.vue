<script setup lang="ts">
const { locale, setLocale } = useLocale();
const fa = computed(() => locale.value === 'fa');
const L = (en: string, persian: string) => (fa.value ? persian : en);
const reducedMotion = ref(false);
const ready = ref(false);
const storageKey = 'dropzone-reduced-motion';

onMounted(() => {
  try { reducedMotion.value = localStorage.getItem(storageKey) === 'true'; } catch { reducedMotion.value = false; }
  ready.value = true;
});
watch(reducedMotion, (value) => {
  if (!ready.value || !import.meta.client) return;
  document.documentElement.classList.toggle('dz-reduced-motion', value);
  try { localStorage.setItem(storageKey, String(value)); } catch { /* Storage may be blocked. */ }
});
useSeoMeta({
  title: () => L('Account settings | DropZone', 'تنظیمات حساب | دراپ‌زون'),
  description: () => L('Personalize the DropZone interface.', 'تنظیمات نمایش و دسترسی‌پذیری دراپ‌زون.'),
});
</script>

<template>
  <AccountShell>
    <div class="dz-preferences">
      <header class="dz-preferences-heading">
        <span>{{ L('PLAYER PREFERENCES', 'تنظیمات کاربری') }}</span>
        <h2>{{ L('Make DropZone yours.', 'دراپ‌زون رو برای خودت تنظیم کن.') }}</h2>
        <p>{{ L('Personalize the appearance of DropZone. Advanced security settings are not available yet.', 'ظاهر سایت را مطابق سلیقه‌ات تنظیم کن. تنظیمات امنیتی پیشرفته فعلاً در دسترس نیست.') }}</p>
      </header>
      <section class="dz-preferences-card" aria-labelledby="dz-language-title">
        <div class="dz-preferences-title">
          <span class="dz-preferences-icon" aria-hidden="true">◎</span>
          <div><h3 id="dz-language-title">{{ L('Language', 'زبان سایت') }}</h3><p>{{ L('Choose the language of the storefront.', 'زبان نمایش فروشگاه رو انتخاب کن.') }}</p></div>
        </div>
        <div class="dz-language-options" role="group" :aria-label="L('Website language', 'زبان سایت')">
          <button type="button" :class="{ selected: locale === 'fa' }" :aria-pressed="locale === 'fa'" @click="setLocale('fa')">فارسی <small>FA</small></button>
          <button type="button" :class="{ selected: locale === 'en' }" :aria-pressed="locale === 'en'" @click="setLocale('en')">English <small>EN</small></button>
        </div>
      </section>
      <section class="dz-preferences-card" aria-labelledby="dz-motion-title">
        <div class="dz-preferences-title">
          <span class="dz-preferences-icon" aria-hidden="true">✧</span>
          <div><h3 id="dz-motion-title">{{ L('Reduced motion', 'کاهش انیمیشن‌ها') }}</h3><p>{{ L('Reduce nonessential movement and transitions across the site.', 'حرکت‌ها و انیمیشن‌های غیرضروری سایت رو کاهش بده.') }}</p></div>
        </div>
        <label class="dz-preferences-switch">
          <input v-model="reducedMotion" type="checkbox" :aria-label="L('Reduce motion', 'کاهش انیمیشن‌ها')" >
          <span class="dz-preferences-slider" aria-hidden="true" />
          <strong>{{ reducedMotion ? L('On', 'فعال') : L('Off', 'غیرفعال') }}</strong>
        </label>
      </section>
      <section class="dz-preferences-card" aria-labelledby="dz-security-title">
        <div class="dz-preferences-title">
          <span class="dz-preferences-icon" aria-hidden="true">◇</span>
          <div><h3 id="dz-security-title">{{ L('Profile & account security', 'پروفایل و امنیت حساب') }}</h3><p>{{ L('Edit your profile details here. Password changes and two-factor authentication are not available yet.', 'اطلاعات پروفایل را ویرایش کن. تغییر رمز عبور و ورود دومرحله‌ای فعلاً در دسترس نیست.') }}</p></div>
        </div>
        <NuxtLink class="dz-preferences-link" to="/account/profile">{{ L('Edit profile', 'ویرایش پروفایل') }} <span aria-hidden="true">←</span></NuxtLink>
      </section>
      <p class="dz-preferences-footnote">{{ L('Your language and animation preferences are saved in your browser.', 'زبان و تنظیمات انیمیشن در مرورگرت ذخیره می‌شوند.') }}</p>
    </div>
  </AccountShell>
</template>

<style scoped>
.dz-preferences { display:grid; gap:26px; }
.dz-preferences-heading { margin-bottom:12px; }
.dz-preferences-heading>span { font-size:12px; font-weight:800; letter-spacing:.09em; color:var(--color-primary-tint-25); }
.dz-preferences-heading h2 { font-size:clamp(23px,2.8vw,33px); font-weight:850; margin:12px 0; line-height:1.3; }
.dz-preferences-heading p,.dz-preferences-title p { line-height:1.8; color:var(--color-muted); font-size:14px; }
.dz-preferences-card { display:flex; flex-wrap:wrap; justify-content:space-between; gap:24px; align-items:center; padding:clamp(20px,3vw,32px); border-radius:17px; border:1px solid var(--color-info-shade-30); background:linear-gradient(120deg,var(--color-raised),var(--color-primary-foreground)); }
.dz-preferences-title { display:flex; align-items:center; gap:14px; flex:1 1 270px; }
.dz-preferences-title h3 { font-size:17px; font-weight:800; margin:0 0 4px; }
.dz-preferences-title p { margin:0; }
.dz-preferences-icon { display:grid; place-items:center; flex:0 0 45px; width:45px; height:45px; border-radius:13px; background:color-mix(in srgb, var(--color-primary) 10.98%, transparent); color:var(--color-primary-tint-50); font-size:24px; }
.dz-language-options { display:flex; gap:12px; }
.dz-language-options button { background:var(--color-surface); border:1px solid var(--color-info-shade-45); padding:11px 17px; border-radius:10px; color:var(--color-foreground); cursor:pointer; font-weight:750; }
.dz-language-options button.selected { border-color:var(--color-primary-tint-25); background:color-mix(in srgb, var(--color-primary) 15.69%, transparent); color:var(--color-primary-tint-75); }
.dz-language-options small { margin-inline-start:8px; font-size:10px; opacity:.65; }
.dz-preferences-switch { display:inline-flex; align-items:center; gap:12px; cursor:pointer; }
.dz-preferences-switch input { position:absolute; opacity:0; width:1px; height:1px; }
.dz-preferences-slider { position:relative; display:inline-block; width:54px; height:30px; background:var(--color-info-shade-30); border:1px solid var(--color-info-shade-60); border-radius:99px; transition:background .2s; }
.dz-preferences-slider:before { content:''; position:absolute; width:22px; height:22px; border-radius:50%; top:3px; inset-inline-start:4px; background:var(--color-foreground); transition:transform .2s; }
.dz-preferences-switch input:checked + .dz-preferences-slider { background:var(--color-primary); border-color:var(--color-primary-tint-50); }
.dz-preferences-switch input:checked + .dz-preferences-slider:before { transform:translateX(22px); background:var(--color-primary-foreground); }
.dz-preferences-switch:dir(rtl) input:checked + .dz-preferences-slider:before { transform:translateX(-22px); }
.dz-preferences-switch input:focus-visible + .dz-preferences-slider { outline:3px solid var(--color-primary-tint-50); outline-offset:3px; }
.dz-preferences-switch strong { min-width:48px; color:var(--color-foreground); }
.dz-preferences-link { flex-shrink:0; display:inline-flex; align-items:center; gap:10px; color:var(--color-primary-tint-50); border:1px solid var(--color-primary-shade-60); padding:11px 16px; border-radius:9px; font-weight:750; }
.dz-preferences-footnote { color:var(--color-muted); font-size:12px; line-height:1.85; margin:0; }
@media(max-width:600px) { .dz-preferences-card { align-items:stretch; padding:20px; gap:20px; }.dz-preferences { gap:22px; }.dz-language-options { width:100%; }.dz-language-options button { flex:1; } }
</style>
