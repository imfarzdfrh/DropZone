<script setup lang="ts">
const { t } = useLocale();
useSeoMeta({
  title: () => t('Create account | Dropzone'),
  description: () => t('Create a Dropzone account and find your next gaming skin.'),
});
</script>

<template>
  <AuthPage mode="signup" />
</template>
