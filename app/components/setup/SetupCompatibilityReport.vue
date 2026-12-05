<script setup lang="ts">
import type { SetupSlot } from '~/data/setup/parts';
import type { SetupEvaluation } from '~/utils/setupCompatibility';

// The detailed compatibility report is no longer shown. Keep actionable
// warnings for actual blocking conflicts; never imply unknown = verified.
const props = defineProps<{ compatibility: SetupEvaluation }>();
const emit = defineEmits<{ fix: [slot: SetupSlot] }>();
const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
const criticalIssues = computed(() => props.compatibility.issues.filter(issue => issue.severity === 'error'));
</script>

<template>
  <div v-if="compatibility.verdict === 'incompatible'" class="studio-conflict-alert" role="status">
    <p class="studio-conflict-title">{{ L('Incompatible components', 'قطعات ناسازگار') }}</p>
    <div v-for="issue in criticalIssues" :key="issue.key" class="studio-report-issue critical">
      <span aria-hidden="true">!</span>
      <p>{{ L(issue.en, issue.fa) }}</p>
      <Button type="button" variant="outline" size="sm" @click="emit('fix', issue.slots[0]!)">{{ L('Fix', 'اصلاح') }}</Button>
    </div>
  </div>
</template>
