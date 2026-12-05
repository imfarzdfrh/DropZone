<script setup lang="ts">
defineProps<{
  selectedCount: number;
  slotCount: number;
  confirmationOpen: boolean;
}>();

const emit = defineEmits<{
  'update:confirmationOpen': [value: boolean];
  clear: [];
}>();

const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
</script>

<template>
  <div class="studio-summary-heading">
    <div>
      <h2>{{ L('Your selected setup', 'خلاصه ستاپ انتخابی شما') }}</h2>
      <p>{{ L('Your desk and PC configuration', 'پیکربندی سیستم و میز') }}</p>
    </div>
    <span class="studio-summary-count"><bdi>{{ selectedCount }} / {{ slotCount }}</bdi> {{ L('items', 'قطعه') }}</span>
    <div class="studio-clear-actions">
      <button
        v-if="!confirmationOpen" type="button" class="studio-clear-trigger"
        :disabled="!selectedCount" @click="emit('update:confirmationOpen', true)">
        <StoreIcon name="close" :size="15" />
        {{ L('Start over — clear all', 'شروع از صفر · پاک کردن انتخاب‌ها') }}
      </button>
      <div v-else class="studio-clear-confirmation" role="group" :aria-label="L('Confirm clearing the setup', 'تأیید پاک‌کردن ستاپ')">
        <span>{{ L('Remove every selected item?', 'همه قطعات انتخاب‌شده حذف بشن؟') }}</span>
        <div>
          <button type="button" class="studio-clear-cancel" @click="emit('update:confirmationOpen', false)">{{ L('Cancel', 'انصراف') }}</button>
          <button type="button" class="studio-clear-accept" @click="emit('clear')">{{ L('Clear all', 'بله، پاک کن') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
