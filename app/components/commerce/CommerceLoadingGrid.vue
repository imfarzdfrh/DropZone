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
.dz-loading { width: 100%; min-width: 0; margin: 18px 0; }
.dz-loading-heading { margin: 0 0 14px; color: var(--dz-muted, #b3c1ce); font-size: 14px; line-height: 1.7; }
.dz-loading-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
.dz-loading-card { min-width: 0; overflow: hidden; border: 1px solid var(--dz-border, #364454); border-radius: 15px; background: var(--dz-surface, #182433); }
.dz-loading-card-image { width: 100%; aspect-ratio: 4 / 3; }
.dz-loading-card-body, .dz-loading-copy { display: grid; align-content: start; gap: 16px; padding: 20px; }
.dz-loading-line { display: block; width: 100%; height: 12px; border-radius: 6px; }
.dz-loading-line.short { width: 45%; }
.dz-loading-line.title { width: 78%; height: 22px; }
.dz-loading-detail { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 24px; }
.dz-loading-image { min-height: 390px; border: 1px solid var(--dz-border, #364454); border-radius: 15px; }
.dz-loading-copy { padding-top: 35px; }
.dz-loading-shimmer { background: linear-gradient(110deg, #263647 10%, #34485a 44%, #263647 80%); background-size: 230% 100%; animation: dz-loading-pulse 1.8s ease-in-out infinite; }
@keyframes dz-loading-pulse { to { background-position-x: -230%; } }
@media(max-width:1120px) { .dz-loading-grid { grid-template-columns: repeat(3, minmax(0,1fr)); } }
@media(max-width:720px) {
  .dz-loading-grid { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
  .dz-loading-card-body { padding: 14px; gap: 12px; }
  .dz-loading-detail { grid-template-columns: 1fr; }
  .dz-loading-image { min-height: 270px; }
  .dz-loading-copy { padding: 12px 0; }
}
@media(max-width:420px) { .dz-loading-grid { grid-template-columns: 1fr; } }
@media(prefers-reduced-motion:reduce) { .dz-loading-shimmer { animation: none; } }
</style>
