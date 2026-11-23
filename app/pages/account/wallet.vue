<script setup lang="ts">
import { validDeposit } from '~/utils/storeValidation';
const { t, date } = useLocale();
const account = useAccount();
const amount = ref(10);
const customAmount = ref('');
const step = ref<'amount' | 'payment'>('amount');
const message = ref('');
const selectedAmount = computed(() =>
  customAmount.value ? Number(customAmount.value) : amount.value,
);
const formattedDate = (value: string) =>
  date(value, { month: 'short', day: 'numeric', year: 'numeric' });

function continueToPayment() {
  message.value = '';
  if (!validDeposit(selectedAmount.value)) {
    message.value = 'Choose an amount between $5 and $500 with at most two decimal places.';
    return;
  }
  step.value = 'payment';
}

function recordPendingRequest() {
  if (account.requestDeposit(selectedAmount.value)) {
    message.value =
      'Payment is currently unavailable. No funds were added to your wallet.';
    step.value = 'amount';
    customAmount.value = '';
    amount.value = 10;
  } else {
    message.value = 'Unable to record this amount. Check your session and deposit amount.';
    step.value = 'amount';
  }
}

useSeoMeta({
  title: () => t('Wallet | Dropzone'),
  description: () => t('View your Dropzone wallet and transaction history.'),
});
</script>

<template>
  <AccountShell>
    <div v-if="account.isReal" class="account-panel" style="padding: 28px">
      <h2>{{ t('Wallet currently unavailable') }}</h2>
      <p>{{ t('No real funds are stored or available for spending. Payments are disabled.') }}</p>
    </div>
    <div v-else class="wallet-page-content">
      <Card as="section" class="wallet-card">
        <Card as="div" class="wallet-card-top justify-start gap-2.5">
          <span class="wallet-symbol" aria-hidden="true">◈</span
          ><span>{{ t('DROPZONE WALLET') }}</span>
        </Card>
        <span class="wallet-label">{{ t('AVAILABLE BALANCE') }}</span>
        <strong class="wallet-amount">${{ account.user.value?.walletBalance.toFixed(2) }}</strong>
        <Card as="div" class="wallet-card-bottom">
          <span>{{ t('PLAYER FUNDS') }}</span><span>•••• &nbsp; •••• &nbsp; •••• &nbsp; 2048</span>
        </Card>
        <span class="wallet-card-grid" aria-hidden="true" />
      </Card>

      <Card as="section" class="account-panel add-funds-panel">
        <CardHeader class="account-section-heading">
          <div>
            <span class="account-overline">{{ t('LOAD YOUR WALLET') }}</span>
            <h2>{{ t('Add funds') }}</h2>
            <CardDescription>{{ t('Choose an amount to add to your wallet.') }}</CardDescription>
          </div>
        </CardHeader>
        <div v-if="step === 'amount'" class="funds-step">
          <div class="fund-amount-options" role="group" :aria-label="t('Choose deposit amount')">
            <Button
              v-for="value in [5, 10, 25, 50]"
              :key="value"
              variant="outline"
              size="sm"
              type="button"
              :class="{ 'fund-amount-active': !customAmount && amount === value }"
              :aria-pressed="!customAmount && amount === value"
              @click="
                amount = value;
                customAmount = '';
              "
            >
              ${{ value }}
            </Button>
          </div>
          <Label class="account-field"
            ><span>{{ t('Custom amount') }} <small>{{ t('$5 minimum · $500 maximum') }}</small></span
            ><span class="currency-input"
              ><i>$</i
              ><Input
                v-model="customAmount"
                type="number"
                min="5"
                max="500"
                step="0.01"
                placeholder="Enter amount"
                @input="amount = 0" /></span
          ></Label>
          <Button type="button" @click="continueToPayment"
            >{{ t('Continue to payment') }} <StoreIcon name="arrow" :size="18" /></Button
          >
        </div>
        <div v-else class="payment-placeholder">
          <div>
            <span class="account-overline">{{ t('PAYMENT STEP') }}</span
            ><strong>${{ selectedAmount.toFixed(2) }}</strong>
            <p>
              {{ t('Payment is currently unavailable. Confirming this step will not add funds.') }}
            </p>
          </div>
          <div class="payment-step-actions">
            <Button
              variant="ghost"
              size="sm"
              class="account-text-button"
              type="button"
              @click="step = 'amount'"
            >
              ← {{ t('Change amount') }}</Button
            ><Button type="button" variant="secondary" @click="recordPendingRequest"
              >{{ t('Record pending request') }}</Button
            >
          </div>
        </div>
        <p v-if="message" class="account-form-message" role="status">{{ t(message) }}</p>
        <p class="wallet-safety-note">
          {{ t('Wallet top-ups are unavailable at this time.') }}
        </p>
      </Card>

      <Card as="section" class="account-panel transaction-panel">
        <CardHeader class="account-section-heading">
          <div>
            <span class="account-overline">{{ t('WALLET ACTIVITY') }}</span>
            <h2>{{ t('Transactions') }}</h2>
          </div>
          <span class="transaction-count">{{ account.transactions.value.length }} {{ t('RECORDS') }}</span>
        </CardHeader>
        <div v-if="account.transactions.value.length" class="transaction-list grid">
          <article
            v-for="transaction in account.transactions.value"
            :key="transaction.id"
            class="transaction-row"
          >
            <span
              class="transaction-icon"
              :class="`transaction-icon-${transaction.type.toLowerCase()}`"
              aria-hidden="true"
            >
              <StoreIcon v-if="transaction.type === 'Purchase'" name="card" :size="18" />
              <StoreIcon v-else-if="transaction.type === 'Refund'" name="wallet" :size="18" />
              <template v-else>+</template>
            </span>
            <div class="transaction-description">
              <strong>{{ t(transaction.description) }}</strong
              ><span>{{ t(transaction.type) }} · {{ formattedDate(transaction.date) }}</span>
            </div>
            <span
              class="transaction-status"
              :class="`status-${transaction.status.toLowerCase()}`"
              >{{ t(transaction.status) }}</span
            >
            <strong class="transaction-amount"
              >{{ transaction.amount < 0 ? '−' : '+' }}${{
                Math.abs(transaction.amount).toFixed(2)
              }}</strong
            >
          </article>
        </div>
        <div v-else class="transaction-empty">
          <span>◈</span>
          <p>{{ t('No wallet activity yet.') }}</p>
        </div>
      </Card>
    </div>
  </AccountShell>
</template>
