<script setup lang="ts">
const { t } = useLocale();
defineProps<{
  overline: string;
  title: string;
  description: string;
  actionLabel: string;
  actionTo: string;
  count?: string;
}>();
</script>

<template>
  <AccountShell>
    <Card as="section" class="account-panel account-placeholder-panel">
      <CardHeader class="account-section-heading">
        <div>
          <span class="account-overline">{{ t(overline) }}</span>
          <h2>{{ t(title) }}</h2>
        </div>
        <span v-if="count" class="transaction-count">{{ t(count) }}</span>
      </CardHeader>
      <p>{{ t(description) }}</p>
      <Button variant="ghost" class="account-placeholder-link" :to="actionTo"
        >{{ t(actionLabel) }} <StoreIcon name="arrow" :size="18" /></Button
      >
      <span class="account-placeholder-note"
        >{{ t('DEMO ACCOUNT · CONNECTED DATA IS NOT AVAILABLE YET') }}</span
      >
    </Card>
  </AccountShell>
</template>
