<script setup lang="ts">
const { locale, direction } = useLocale();
const route = useRoute();
const showSupportChat = computed(() =>
  !route.path.startsWith('/admin')
  && !['/login', '/signup', '/setup-builder'].includes(route.path),
);
useHead({ htmlAttrs: { lang: locale, dir: direction } });
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <SupportChatWidget v-if="showSupportChat" />
</template>
