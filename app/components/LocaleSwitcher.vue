<script setup lang="ts">
import { useId } from 'vue';

const { locale, setLocale } = useLocale();
const route = useRoute();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const menuId = useId();

function onOutsideClick(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}
function onEscape() {
  if (!open.value) return;
  open.value = false;
  trigger.value?.focus();
}
function closeMenu() {
  open.value = false;
}
async function chooseLanguage(value: 'en' | 'fa') {
  closeMenu();
  if (locale.value !== value) setLocale(value);
  const match = route.path.match(/^\/(?:fa\/)?product\/([^/]+)$/);
  if (match) await navigateTo((value === 'fa' ? '/fa' : '') + '/product/' + match[1]);
  trigger.value?.focus();
}
onMounted(() => document.addEventListener('pointerdown', onOutsideClick));
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsideClick));
watch(() => route.fullPath, closeMenu);
</script>

<template>
  <div
    ref="root"
    class="dz-language-picker"
    role="group"
    aria-label="Language / زبان"
    @keydown.esc.stop="onEscape"
  >
    <button
      ref="trigger"
      type="button"
      class="dz-language-trigger"
      aria-haspopup="true"
      :aria-expanded="open"
      :aria-controls="menuId"
      :aria-label="locale === 'fa' ? 'زبان: فارسی' : 'Language: English'"
      @click="open = !open"
    >
      <StoreIcon name="globe" :size="18" />
      <span class="dz-language-current" lang="en">{{ locale === 'fa' ? 'FA' : 'EN' }}</span>
      <StoreIcon name="chevron" :size="14" />
    </button>
    <div v-if="open" :id="menuId" class="dz-language-menu" aria-label="Choose language">
      <button
        type="button"
        class="dz-language-choice"
        lang="fa"
        dir="rtl"
        :aria-pressed="locale === 'fa'"
        @click="chooseLanguage('fa')"
      >
        <span>فارسی</span>
        <StoreIcon v-if="locale === 'fa'" name="check" :size="16" />
      </button>
      <button
        type="button"
        class="dz-language-choice"
        lang="en"
        dir="ltr"
        :aria-pressed="locale === 'en'"
        @click="chooseLanguage('en')"
      >
        <span>English</span>
        <StoreIcon v-if="locale === 'en'" name="check" :size="16" />
      </button>
    </div>
  </div>
</template>

<style scoped>
@reference "tailwindcss";

.dz-language-picker {
  @apply relative flex-none;
  direction: ltr;
}

.dz-language-trigger {
  @apply inline-flex items-center justify-center gap-[8px];
  min-width: 88px;
  min-height: 42px;
  padding: 0 11px;
  color: var(--color-foreground);
  background: color-mix(in srgb, var(--color-raised) 55%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-info-shade-90) 20%, transparent);
  border-radius: 13px;
  cursor: pointer;
  transition: border-color 180ms ease, color 180ms ease, background 180ms ease;
}

.dz-language-trigger:hover,
.dz-language-trigger[aria-expanded='true'] {
  border-color: color-mix(in srgb, var(--color-info) 52%, transparent);
  background: color-mix(in srgb, var(--color-info-shade-15) 80%, transparent);
  color: var(--color-white);
}

.dz-language-trigger :deep(.store-icon:first-child) { color: var(--color-info-tint-25); }
.dz-language-trigger :deep(.store-icon:last-child) { opacity: 0.65; }

.dz-language-current {
  font: 750 11px/1.2 ui-sans-serif, system-ui, sans-serif;
  letter-spacing: .08em;
}

.dz-language-menu {
  @apply absolute z-[80];
  top: calc(100% + 12px);
  inset-inline-end: 0;
  @apply w-[162px] grid gap-[6px] p-[8px];
  color: var(--color-foreground);
  background: var(--color-surface);
  border: 1px solid color-mix(in srgb, var(--color-info-shade-90) 28%, transparent);
  border-radius: 14px;
  box-shadow: 0 20px 45px color-mix(in srgb, var(--color-black) 35%, transparent);
}

.dz-language-choice {
  @apply flex items-center justify-between w-full;
  min-height: 44px;
  padding: 11px 12px;
  color: var(--color-muted);
  background: transparent;
  border: 0;
  border-radius: 9px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 650;
  text-align: start;
  transition: background 180ms ease, color 180ms ease;
}

.dz-language-choice:hover,
.dz-language-choice[aria-pressed='true'] {
  background: color-mix(in srgb, var(--color-info-shade-75) 13%, transparent);
  color: var(--color-white);
}

.dz-language-choice :deep(.store-icon) { color: var(--color-info-tint-25); }
.dz-language-trigger:focus-visible,
.dz-language-choice:focus-visible {
  outline: 2px solid var(--color-info-tint-25);
  outline-offset: 3px;
}

@media (max-width: 760px) {
  .dz-language-trigger {
    min-width: 68px;
    min-height: 42px;
    padding-inline: 8px;
    gap: 5px;
  }
  .dz-language-trigger :deep(.store-icon:first-child) { width: 17px; height: 17px; }
}
@media (prefers-reduced-motion: reduce) {
  .dz-language-trigger, .dz-language-choice { transition: none; }
}
</style>
