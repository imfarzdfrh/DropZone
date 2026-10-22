<script setup lang="ts">
const { locale, direction } = useLocale();
useHead({ htmlAttrs: { lang: locale, dir: direction } });
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
