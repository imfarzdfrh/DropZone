<script setup lang="ts">
import type { SetupSlot } from '~/data/setup/parts';
import type { SetupEvaluation } from '~/utils/setupCompatibility';

defineProps<{
  compatibility: SetupEvaluation;
  estimateWatts: number;
}>();

const emit = defineEmits<{ fix: [slot: SetupSlot] }>();
const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
</script>

<template>
  <div class="studio-system-report">
    <div class="studio-report-title">
      <span>{{ L('Evidence-based compatibility', 'سازگاری مستند قطعات') }}</span>
      <span :class="compatibility.verdict === 'compatible' ? 'studio-status-good' : compatibility.verdict === 'incompatible' ? 'studio-status-bad' : 'studio-status-unknown'">
        {{ compatibility.verdict === 'incompatible'
          ? L('INCOMPATIBLE', 'ناسازگار')
          : compatibility.verdict === 'compatible'
            ? L('VERIFIED COMPATIBLE', 'سازگاری تأییدشده')
            : L('NOT VERIFIED', 'نیازمند بررسی') }}
      </span>
    </div>
    <p v-if="estimateWatts" class="studio-power-estimate">
      {{ L('Illustrative PSU estimate (not a certified minimum)', 'برآورد نمونه توان پاور (نه حداقل قطعی)') }}
      <bdi>{{ estimateWatts }} W</bdi>
    </p>
    <div v-if="compatibility.verdict === 'compatible'" class="studio-report-ok">
      <StoreIcon name="check" :size="17" />
      <span>{{ L('All required rules have verified evidence for these exact models.', 'همه بررسی‌های لازم برای مدل‌های دقیق انتخابی مستند و تأیید شده‌اند.') }}</span>
    </div>
    <div v-else-if="compatibility.verdict === 'unknown'" class="studio-report-issue">
      <span aria-hidden="true">i</span>
      <p>{{ L(
        'Not certified: ' + compatibility.missingSlots.length + ' missing PC categories and ' + compatibility.pendingRules.length + ' checks without verified evidence (including BIOS, clearance and connectors).',
        'سازگاری هنوز تأیید نشده: ' + compatibility.missingSlots.length + ' دسته قطعه انتخاب نشده و ' + compatibility.pendingRules.length + ' بررسی مدرک معتبر ندارد (از جمله BIOS، فضای کیس و کانکتورها).'
      ) }}</p>
    </div>
    <p class="studio-summary-note">{{ L(
      compatibility.verifiedRules.length + ' manufacturer-sourced checks • sample data never counts as verification.',
      compatibility.verifiedRules.length + ' بررسی با سند سازنده • اطلاعات نمونه به‌عنوان تأیید محاسبه نمی‌شوند.'
    ) }}</p>
    <div v-for="issue in compatibility.issues" :key="issue.key" class="studio-report-issue" :class="{ critical: issue.severity === 'error' }">
      <span aria-hidden="true">{{ issue.severity === 'error' ? '!' : 'i' }}</span>
      <p>{{ L(issue.en, issue.fa) }}</p>
      <Button type="button" variant="outline" size="sm" @click="emit('fix', issue.slots[0]!)">{{ L('Fix', 'اصلاح') }}</Button>
    </div>
  </div>
</template>
