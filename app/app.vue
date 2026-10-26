<script setup lang="ts">
const { locale, direction } = useLocale();
const route = useRoute();
// Hide the floating shortcut where it could obstruct contact/checkout/account forms.
const showSupportChat = computed(() =>
  !route.path.startsWith('/admin') &&
  !route.path.startsWith('/account') &&
  !['/login', '/signup', '/support', '/checkout', '/setup-builder'].includes(route.path),
);
useHead({ htmlAttrs: { lang: locale, dir: direction } });
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <SupportChatWidget v-if="showSupportChat" />
</template>
