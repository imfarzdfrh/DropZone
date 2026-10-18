<script setup lang="ts">
const { locale, setLocale } = useLocale();
</script>

<template>
  <div class="dz-locale-switch" role="group" aria-label="Language / زبان">
    <button
      type="button"
      class="dz-locale-option"
      :aria-pressed="locale === 'fa'"
      lang="fa"
      dir="rtl"
      @click="setLocale('fa')"
    >فارسی</button>
    <button
      type="button"
      class="dz-locale-option"
      :aria-pressed="locale === 'en'"
      lang="en"
      dir="ltr"
      @click="setLocale('en')"
    >EN</button>
  </div>
</template>
