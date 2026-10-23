<script setup lang="ts">
const { t } = useLocale();
</script>
<template>
  <div class="store-layout">
    <div class="store-main"><slot /></div>
    <aside class="store-sidebar">
      <span class="section-kicker">{{ t("FIND YOUR NEXT UPGRADE") }}</span>
      <h2>{{ t("Shop by category") }}</h2>
      <CategoryNavigation />
    </aside>
  </div>
</template>
