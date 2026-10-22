<script setup lang="ts">
const { t } = useLocale();
useSeoMeta({
  title: () => t('Sign in | Dropzone'),
  description: () => t('Sign in to your Dropzone account and get back to your loadout.'),
});
</script>

<template>
  <AuthPage mode="login" />
</template>
