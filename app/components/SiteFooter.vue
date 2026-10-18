<script setup lang="ts">
const { t } = useLocale();
</script>
<template>
  <footer class="dz-footer">
    <div>
      <NuxtLink class="dz-logo" to="/">DROPZONE<span class="dz-logo-dot">.</span></NuxtLink>
      <p>{{ t("Your game. Your setup. Your next level.") }}</p>
    </div>
    <nav aria-label="Footer navigation">
      <NuxtLink to="/shop">{{ t("Shop all") }}</NuxtLink><NuxtLink to="/how-it-works">{{ t("How it works") }}</NuxtLink
      ><NuxtLink to="/support">{{ t("Support") }}</NuxtLink>
    </nav>
    <span>{{ t("Demo storefront") }}<br >© {{ new Date().getFullYear() }} Dropzone</span>
  </footer>
</template>
