<script setup lang="ts">
import { computed } from 'vue';
import { NuxtLink } from '#components';
import type { RouteLocationRaw } from 'vue-router';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';
type ButtonType = 'button' | 'submit' | 'reset';

interface Props {
  to?: RouteLocationRaw;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  block?: boolean;
  type?: ButtonType;
  /** Keep action feedback visible while a composite button is disabled. */
  feedback?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  to: undefined,
  variant: 'primary',
  size: 'md',
  loading: false,
  disabled: false,
  block: false,
  type: 'button',
  feedback: false,
});

const buttonClasses = computed(() => [
  'group/button ui-button relative isolate inline-flex items-center justify-center gap-2 overflow-hidden text-center cursor-pointer touch-manipulation',
  'rounded-[var(--dz-radius)] border border-transparent font-semibold whitespace-normal leading-[1.3] transition-all duration-300',

  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
  'disabled:cursor-not-allowed',
  { 'disabled:opacity-50': !props.feedback },

  {
    'bg-primary text-primary-foreground shadow-md shadow-primary/10':
      props.variant === 'primary',
    'bg-surface text-foreground':
      props.variant === 'secondary',
    'bg-primary/10 text-primary-text aria-pressed:bg-primary/20': props.variant === 'outline',
    'bg-transparent text-foreground hover:bg-surface/40': props.variant === 'ghost',
    'bg-danger/10 text-danger-tint-50': props.variant === 'danger',
    'min-h-11 px-3 text-sm': props.size === 'sm',
    'min-h-12 px-4 text-base': props.size === 'md',
    'min-h-12 px-6 text-base': props.size === 'lg',
    'min-h-11 w-11 shrink-0 p-0': props.size === 'icon',
    'w-full': props.block,
  },
]);

const liquidClasses = computed(() => {
  switch (props.variant) {
    case 'primary':
      return 'bg-primary-hover';
    case 'secondary':
    case 'ghost':
      return 'bg-primary/10';
    case 'outline':
      return 'bg-primary';
    case 'danger':
      return 'bg-danger-hover';
    default:
      return 'bg-primary';
  }
});

const contentClasses = computed(() => [
  'ui-button-content relative z-10 flex items-center gap-2 transition-colors duration-300',
  {
    'group-hover/button:text-primary-foreground group-disabled/button:text-primary-text!': props.variant === 'outline',
    'group-hover/button:text-white': props.variant === 'danger',
    'group-disabled/button:text-danger-tint-50!': props.variant === 'danger',
  },
]);

const isDisabled = computed(() => props.disabled || props.loading);
const element = ref<{ $el?: HTMLElement; focus?: () => void } | null>(null);
defineExpose({
  focus: () => {
    const target = element.value?.$el || element.value;
    (target as HTMLElement | null)?.focus();
  },
});
</script>

<template>
  <component
    :is="to && !isDisabled ? NuxtLink : 'button'"
    ref="element"
    :to="to && !isDisabled ? to : undefined"
    :class="buttonClasses"
    :data-variant="variant"
    :data-size="size"
    :disabled="isDisabled || undefined"
    :type="to && !isDisabled ? undefined : type"
    :aria-busy="loading ? 'true' : undefined"
  >
    <!-- Liquid -->
    <span
      :class="[
        'ui-button-liquid pointer-events-none absolute inset-y-0 left-0 z-0 w-full origin-left rtl:origin-right scale-x-0',
        'transition-transform duration-300 ease-out group-hover/button:scale-x-100 group-disabled/button:scale-x-0',
        liquidClasses,
      ]"
      aria-hidden="true"
    />

    <!-- Content -->
    <span :class="contentClasses">
      <span
        v-if="loading"
        class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
        aria-hidden="true"
      />

      <slot />
    </span>
  </component>
</template>

<style scoped>
/* Native button/link resets are unlayered; keep these semantic visual tokens
   here so Tailwind's layered utilities cannot be overridden by those resets. */
.ui-button {
  border-color: var(--dz-panel-border);
  font-family: inherit;
  font-weight: 600;
  line-height: 1.3;
}
.ui-button:is([data-variant='secondary'], [data-variant='outline'], [data-variant='danger']):not(:focus-visible) {
  box-shadow: var(--dz-panel-shadow);
}
.ui-button[data-size='sm'] { font-size: 0.875rem; }
.ui-button[data-size='md'], .ui-button[data-size='lg'] { font-size: 1rem; }
.ui-button[data-variant='primary'] { color: var(--color-primary-foreground); }
.ui-button[data-variant='secondary'], .ui-button[data-variant='ghost'] { color: var(--color-foreground); }
.ui-button[data-variant='outline'] { color: var(--color-primary-text); }
.ui-button[data-variant='danger'] { color: var(--color-danger-tint-50); }
.ui-button-content {
  width: 100%;
  min-width: 0;
  justify-content: inherit;
  gap: inherit;
  font-size: inherit;
}

@media (prefers-reduced-motion: reduce) {
  .ui-button,
  .ui-button-content,
  .ui-button-liquid {
    transition: none;
  }
  .ui-button:hover {
    transform: none;
  }
}
</style>
