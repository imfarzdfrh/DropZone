<script setup lang="ts">
import {
  uiFieldFrame,
  uiFieldPlaceholder,
  uiFieldTransition,
  uiFieldInteraction,
  uiFieldError,
} from '~/utils/uiFieldClasses';
const { t } = useLocale();
type InputSize = 'sm' | 'md' | 'lg';

interface Props {
  modelValue?: string | number;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  size?: InputSize;
  modelModifiers?: { trim?: boolean };
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  type: 'text',
  placeholder: '',
  disabled: false,
  error: false,
  size: 'md',
  modelModifiers: () => ({}),
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const handleInput = (event: Event) => {
  const target = event.target as HTMLInputElement;

  if (props.type !== 'file')
    emit('update:modelValue', props.modelModifiers.trim ? target.value.trim() : target.value);
};
const element = ref<HTMLInputElement | null>(null);
defineExpose({
  click: () => element.value?.click(),
  clear: () => {
    if (element.value) element.value.value = '';
  },
});
</script>

<template>
  <input
    ref="element"
    :value="type === 'file' ? undefined : modelValue"
    :type="type"
    :placeholder="t(placeholder)"
    :disabled="disabled"
    :class="[
      uiFieldFrame,
      uiFieldPlaceholder,
      uiFieldTransition,
      uiFieldInteraction,
      error ? uiFieldError : '',

      {
        'min-h-11 px-3 text-base': size === 'sm',
        'min-h-11 px-4 text-base': size === 'md',
        'min-h-12 px-4 text-base': size === 'lg',
      },
    ]"
    :aria-invalid="error ? 'true' : undefined"
    @input="handleInput"
  >
</template>
