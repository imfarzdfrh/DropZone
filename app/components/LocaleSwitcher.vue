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
.dz-language-picker {
  position: relative;
  flex: none;
  direction: ltr;
}

.dz-language-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 88px;
  min-height: 42px;
  padding: 0 11px;
  color: #cfdae9;
  background: rgb(25 38 54 / 55%);
  border: 1px solid rgb(129 160 192 / 20%);
  border-radius: 13px;
  cursor: pointer;
  transition: border-color 180ms ease, color 180ms ease, background 180ms ease;
}

.dz-language-trigger:hover,
.dz-language-trigger[aria-expanded='true'] {
  border-color: rgb(92 204 228 / 52%);
  background: rgb(29 53 69 / 80%);
  color: #fff;
}

.dz-language-trigger :deep(.store-icon:first-child) { color: #78cddd; }
.dz-language-trigger :deep(.store-icon:last-child) { opacity: 0.65; }

.dz-language-current {
  font: 750 11px/1.2 ui-sans-serif, system-ui, sans-serif;
  letter-spacing: .08em;
}

.dz-language-menu {
  position: absolute;
  z-index: 80;
  top: calc(100% + 9px);
  inset-inline-end: 0;
  width: 162px;
  display: grid;
  gap: 4px;
  padding: 6px;
  color: #e9f2fc;
  background: #111e30;
  border: 1px solid rgb(126 174 214 / 28%);
  border-radius: 14px;
  box-shadow: 0 20px 45px rgb(0 0 0 / 35%);
}

.dz-language-choice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 40px;
  padding: 9px 11px;
  color: #c1cfe1;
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
  background: rgb(86 156 204 / 13%);
  color: #fff;
}

.dz-language-choice :deep(.store-icon) { color: #75d9e8; }
.dz-language-trigger:focus-visible,
.dz-language-choice:focus-visible {
  outline: 2px solid #77dce9;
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
