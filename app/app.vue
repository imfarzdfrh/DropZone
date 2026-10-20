<script setup lang="ts">
const { locale, direction } = useLocale();
useHead({ htmlAttrs: { lang: locale, dir: direction } });
// This entire storefront currently uses demo inventory, not real sales. Prevent premature indexing.
useSeoMeta({ robots: 'noindex,follow' });
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
