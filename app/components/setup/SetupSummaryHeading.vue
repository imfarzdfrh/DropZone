<script setup lang="ts">
defineProps<{
  selectedCount: number;
  slotCount: number;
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
  </div>
</template>
