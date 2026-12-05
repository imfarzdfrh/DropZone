<script setup lang="ts">
import {
  uiFieldFrame,
  uiFieldPlaceholder,
  uiFieldTransition,
  uiFieldInteraction,
  uiFieldError,
} from '~/utils/uiFieldClasses';
const { t } = useLocale();
type TextareaSize = 'sm' | 'md' | 'lg';

interface Props {
  modelValue?: string;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  rows?: number;
  size?: TextareaSize;
  resize?: boolean;
  modelModifiers?: { trim?: boolean };
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '',
  disabled: false,
  error: false,
  rows: 4,
  size: 'md',
  resize: true,
  modelModifiers: () => ({}),
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const handleInput = (event: Event) => {
  const target = event.target as HTMLTextAreaElement;

  emit('update:modelValue', props.modelModifiers.trim ? target.value.trim() : target.value);
};
</script>

<template>
  <textarea
    :value="modelValue"
    :placeholder="t(placeholder)"
    :disabled="disabled"
    :rows="rows"
    :class="[
      uiFieldFrame,
      uiFieldPlaceholder,
      uiFieldTransition,
      uiFieldInteraction,
      error ? uiFieldError : '',
      {
        'resize-y': resize,
        'resize-none': !resize,
      },

      {
        'px-3 py-2 text-base': size === 'sm',
        'px-4 py-3 text-base': size === 'md' || size === 'lg',
      },
    ]"
    :aria-invalid="error ? 'true' : undefined"
    @input="handleInput"
  />
</template>
