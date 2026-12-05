<script setup lang="ts">
withDefaults(defineProps<{
  count?: number
  detail?: boolean
}>(), {
  count: 4,
  detail: false,
})
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
</script>

<template>
  <div
    class="dz-loading"
    role="status"
    aria-live="polite"
    :aria-label="fa ? 'در حال دریافت اطلاعات فروشگاه' : 'Loading store content'"
  >
    <p class="dz-loading-heading">
      {{ fa ? 'در حال دریافت اطلاعات...' : 'Loading store content...' }}
    </p>
    <div v-if="detail" class="dz-loading-detail" aria-hidden="true">
      <div class="dz-loading-image dz-loading-shimmer" />
      <div class="dz-loading-copy">
        <span class="dz-loading-line short dz-loading-shimmer" />
        <span class="dz-loading-line title dz-loading-shimmer" />
        <span class="dz-loading-line dz-loading-shimmer" />
        <span class="dz-loading-line dz-loading-shimmer" />
        <span class="dz-loading-line short dz-loading-shimmer" />
      </div>
    </div>
    <div v-else class="dz-loading-grid" aria-hidden="true">
      <div v-for="n in Math.min(8, Math.max(1, count))" :key="n" class="dz-loading-card">
        <div class="dz-loading-card-image dz-loading-shimmer" />
        <div class="dz-loading-card-body">
          <span class="dz-loading-line short dz-loading-shimmer" />
          <span class="dz-loading-line title dz-loading-shimmer" />
          <span class="dz-loading-line dz-loading-shimmer" />
          <span class="dz-loading-line short dz-loading-shimmer" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@reference "tailwindcss";

.dz-loading { @apply w-full min-w-0 m-[18px_0]; }
.dz-loading-heading { margin: 0 0 14px; color: var(--dz-muted, var(--color-muted)); font-size: 14px; line-height: 1.7; }
.dz-loading-grid { @apply grid grid-cols-4 gap-[20px]; }
.dz-loading-card { @apply min-w-0 overflow-hidden rounded-[15px]; border: 1px solid var(--dz-border, var(--color-info-shade-30)); background: var(--dz-surface, var(--color-surface)); }
.dz-loading-card-image { @apply w-full aspect-[4/3]; }
.dz-loading-card-body, .dz-loading-copy { @apply grid content-start gap-[16px] p-[20px]; }
.dz-loading-line { @apply block w-full h-[12px] rounded-[6px]; }
.dz-loading-line.short { @apply w-[45%]; }
.dz-loading-line.title { @apply w-[78%] h-[22px]; }
.dz-loading-detail { @apply grid grid-cols-2 gap-[24px]; }
.dz-loading-image { min-height: 390px; border: 1px solid var(--dz-border, var(--color-info-shade-30)); border-radius: 15px; }
.dz-loading-copy { @apply pt-[35px]; }
.dz-loading-shimmer { background: linear-gradient(110deg, var(--color-border) 10%, var(--color-info-shade-30) 44%, var(--color-border) 80%); background-size: 230% 100%; animation: dz-loading-pulse 1.8s ease-in-out infinite; }
@keyframes dz-loading-pulse { to { background-position-x: -230%; } }
@media(max-width:1120px) { .dz-loading-grid { @apply grid-cols-3; } }
@media(max-width:720px) {
  .dz-loading-grid { @apply grid-cols-2 gap-[12px]; }
  .dz-loading-card-body { @apply p-[14px] gap-[12px]; }
  .dz-loading-detail { grid-template-columns: 1fr; }
  .dz-loading-image { min-height: 270px; }
  .dz-loading-copy { @apply py-[12px] px-0; }
}
@media(max-width:420px) { .dz-loading-grid { grid-template-columns: 1fr; } }
@media(prefers-reduced-motion:reduce) { .dz-loading-shimmer { animation: none; } }
</style>
