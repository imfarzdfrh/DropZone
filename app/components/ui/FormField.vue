<script setup lang="ts">
const { t } = useLocale();
interface Props {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  inputId?: string;
}

withDefaults(defineProps<Props>(), {
  label: '',
  error: '',
  hint: '',
  required: false,
  inputId: '',
});
</script>

<template>
  <div class="w-full">
    <Label v-if="label" :input-id="inputId" :required="required">
      {{ t(label) }}
    </Label>

    <slot />

    <p v-if="error" class="mt-[var(--dz-field-feedback-gap)] text-sm text-danger">
      {{ t(error) }}
    </p>

    <p v-else-if="hint" class="mt-[var(--dz-field-feedback-gap)] text-sm text-muted">
      {{ t(hint) }}
    </p>
  </div>
</template>
