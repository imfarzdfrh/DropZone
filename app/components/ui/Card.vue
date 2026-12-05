<script setup lang="ts">
interface Props {
  hover?: boolean;
  as?: 'div' | 'article' | 'section' | 'aside';
}

withDefaults(defineProps<Props>(), {
  hover: false,
  as: 'div',
});
</script>

<template>
  <component
    :is="as"
    :class="[
      'rounded-[var(--dz-radius)] dz-glass-card border',
      'transition-[transform,box-shadow] duration-300 motion-reduce:transition-none',
      {
        'dz-glass-card-hover motion-safe:hover:-translate-y-1': hover,
      },
    ]"
  >
    <slot />
  </component>
</template>

<style scoped>
.dz-glass-card {
  background: var(--dz-panel-background);
  border-color: var(--dz-panel-border);
  box-shadow: var(--dz-panel-shadow);
}
.dz-glass-card-hover:hover {
  box-shadow: var(--dz-panel-hover-shadow);
}
</style>
