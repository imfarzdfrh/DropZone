<script setup lang="ts">
const { t } = useLocale();
interface SelectOption {
  label: string;
  value: string | number;
  disabled?: boolean;
}

interface Props {
  modelValue?: string | number;
  options?: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
}

withDefaults(defineProps<Props>(), {
  modelValue: '',
  options: () => [],
  placeholder: 'Select an option',
  disabled: false,
  error: false,
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const handleChange = (event: Event) => {
  const target = event.target as HTMLSelectElement;

  emit('update:modelValue', target.value);
};
</script>

<template>
  <select
    :value="modelValue"
    :disabled="disabled"
    :class="[
      'min-h-11 w-full rounded-[var(--dz-radius)] border border-border bg-surface px-4 text-base text-foreground',
      'outline-none transition-[border-color,box-shadow,background-color] duration-200',
      'disabled:cursor-not-allowed disabled:opacity-50',
      'focus-visible:outline-none',

      {
        'border-red-400': error,
      },
    ]"
    :aria-invalid="error ? 'true' : undefined"
    @change="handleChange"
  >
    <option v-if="placeholder" value="" disabled>
      {{ t(placeholder) }}
    </option>

    <option
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      :disabled="option.disabled"
    >
      {{ t(option.label) }}
    </option>
  </select>
</template>
