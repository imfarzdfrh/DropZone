<script setup lang="ts">
const { locale, setLocale } = useLocale();
const route = useRoute();
function chooseLanguage(value: 'en' | 'fa') {
  setLocale(value);
  const match = route.path.match(/^\/(?:fa\/)?product\/([^/]+)$/);
  if (match) void navigateTo((value === 'fa' ? '/fa' : '') + '/product/' + match[1]);
}
</script>

<template>
  <div class="dz-locale-switch" role="group" aria-label="Language / زبان">
    <button
      type="button"
      class="dz-locale-option"
      :aria-pressed="locale === 'fa'"
      lang="fa"
      dir="rtl"
      @click="chooseLanguage('fa')"
    >فارسی</button>
    <button
      type="button"
      class="dz-locale-option"
      :aria-pressed="locale === 'en'"
      lang="en"
      dir="ltr"
      @click="chooseLanguage('en')"
    >EN</button>
  </div>
</template>
