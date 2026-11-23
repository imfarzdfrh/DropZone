<script setup lang="ts">
const { t, locale } = useLocale();
const props = defineProps<{ open: boolean; title: string }>();
const closeLabel = computed(() => locale.value === 'fa'
  ? `بستن ${t(props.title)}`
  : `Close ${t(props.title)}`);
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement | null>(null);
const titleId = useId();
let previousOverflow = '';
function syncOpen(open: boolean) {
  if (!dialog.value) return;
  if (open && !dialog.value.open) {
    previousOverflow = document.body.style.overflow;
    dialog.value.showModal();
    document.body.style.overflow = 'hidden';
  } else if (!open && dialog.value.open) {
    dialog.value.close();
    document.body.style.overflow = previousOverflow;
  }
}
watch(() => props.open, syncOpen);
onMounted(() => syncOpen(props.open));
onBeforeUnmount(() => {
  if (dialog.value?.open) document.body.style.overflow = previousOverflow;
});
</script>
<template>
  <dialog
    ref="dialog"
    class="ui-drawer"
    :aria-labelledby="titleId"
    @cancel.prevent="emit('close')"
    @click="$event.target === dialog && emit('close')"
  >
    <div class="drawer-panel">
      <div class="drawer-heading flex items-center justify-between gap-3 mb-5">
        <h2 :id="titleId">{{ t(title) }}</h2>
        <Button
          variant="ghost"
          size="icon"
          :aria-label="closeLabel"
          autofocus
          @click="emit('close')"
          ><StoreIcon name="close"
        /></Button>
      </div>
      <slot />
    </div>
  </dialog>
</template>
