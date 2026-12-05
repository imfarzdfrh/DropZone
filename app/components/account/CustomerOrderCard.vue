<script setup lang="ts">
import type { CustomerOrder } from '~/types/customerOrders';
import { formatCustomerOrderAmount, customerOrderStatusText } from '~/utils/customerOrderDisplay';

defineProps<{ order: CustomerOrder; expanded: boolean }>();
const emit = defineEmits<{ toggle: [id: string] }>();
const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
const amount = (value: string) => formatCustomerOrderAmount(value, locale.value);
const statusText = (value: string) => customerOrderStatusText(value, locale.value);
</script>

<template>
  <article class="dz-orders-v2-order">
    <div class="dz-orders-v2-order-head">
      <div class="dz-orders-v2-order-heading">
        <strong>{{ L('Order #', 'سفارش شماره ') }}{{ order.order_number }}</strong>
        <time :datetime="order.created_at">
          {{ new Date(order.created_at).toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-US', { timeZone: 'UTC' }) }}
        </time>
      </div>
      <span class="dz-orders-v2-status" :data-status="order.status">
        {{ statusText(order.status) }}
      </span>
    </div>
    <div class="dz-orders-v2-order-bottom">
      <span>{{ L('Total', 'مبلغ کل') }}:
        <b dir="ltr">{{ amount(order.total_toman) }} {{ L('toman', 'تومان') }}</b>
      </span>
      <button
        type="button" class="dz-dash-secondary dz-orders-v2-details-trigger"
        :aria-expanded="expanded"
        :aria-controls="'dz-order-details-' + order.id"
        :aria-label="(expanded
          ? L('Hide details for order #', 'بستن جزئیات سفارش شماره ')
          : L('View details for order #', 'مشاهده جزئیات سفارش شماره ')) + order.order_number"
        @click="emit('toggle', order.id)">
        {{ expanded ? L('Hide details', 'بستن جزئیات') : L('View details', 'مشاهده جزئیات') }}
      </button>
    </div>
    <div v-show="expanded" :id="'dz-order-details-' + order.id" class="dz-orders-v2-detail">
      <p v-if="order.status === 'pending_payment'" class="dz-orders-v2-payment-note">
        {{ L('Payment has not been confirmed. This is not a completed purchase.', 'پرداخت این سفارش تأیید نشده و خرید تکمیل‌شده محسوب نمی‌شود.') }}
      </p>
      <div v-for="(line, index) in order.items" :key="index" class="dz-orders-v2-line">
        <div>
          <strong>{{ line.title }}</strong>
          <small dir="ltr">{{ line.sku }} · ×{{ line.quantity }}</small>
        </div>
        <span dir="ltr">{{ amount(line.line_total_toman) }} {{ L('toman', 'تومان') }}</span>
      </div>
      <div class="dz-orders-v2-total-line">
        <span>{{ L('Subtotal', 'جمع اقلام') }}</span>
        <span dir="ltr">{{ amount(order.subtotal_toman) }} {{ L('toman', 'تومان') }}</span>
      </div>
      <div class="dz-orders-v2-total-line">
        <span>{{ L('Shipping', 'هزینه ارسال') }}</span>
        <span dir="ltr">{{ amount(order.shipping_toman) }} {{ L('toman', 'تومان') }}</span>
      </div>
      <div class="dz-orders-v2-total-line">
        <span>{{ L('Discount', 'تخفیف') }}</span>
        <span dir="ltr">{{ amount(order.discount_toman) }} {{ L('toman', 'تومان') }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.dz-orders-v2-order { padding: clamp(17px, 2.4vw, 26px); border-radius: 14px; border: 1px solid var(--dz-panel-border); background: var(--dz-panel-background);
  box-shadow: var(--dz-panel-shadow);
}
.dz-orders-v2-order-head, .dz-orders-v2-order-bottom { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
.dz-orders-v2-order-heading { display: grid; gap: 6px; }
.dz-orders-v2-order-heading strong { font-size: 16px; }
.dz-orders-v2-order-heading time { color: var(--color-info); font-size: 12px; }
.dz-orders-v2-order-bottom { margin-top: 22px; }
.dz-orders-v2-order-bottom > span { color: var(--color-info); font-size: 13px; }
.dz-orders-v2-order-bottom b { color: var(--color-primary-tint-75); font-weight: 750; }
.dz-orders-v2-status { border: 1px solid var(--color-primary-shade-45); background: color-mix(in srgb, var(--color-primary-shade-45) 18.82%, transparent); border-radius: 999px; color: var(--color-primary-tint-75); padding: 7px 12px; font-size: 12px; font-weight: 750; }
.dz-orders-v2-status[data-status="delivered"], .dz-orders-v2-status[data-status="paid"] { color: var(--color-success-tint-75); border-color: var(--color-info-shade-60); background: color-mix(in srgb, var(--color-info-shade-30) 22.75%, transparent); }
.dz-orders-v2-status[data-status="cancelled"], .dz-orders-v2-status[data-status="refunded"] { color: var(--color-danger-tint-50); border-color: var(--color-danger-shade-45); background: color-mix(in srgb, var(--color-danger-shade-30) 20%, transparent); }
.dz-orders-v2-detail { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--color-info-shade-30); display: grid; gap: 16px; }
.dz-orders-v2-payment-note { margin: 0 0 3px; font-size: 13px; color: var(--color-primary-tint-75); }
.dz-orders-v2-line, .dz-orders-v2-total-line { display: flex; justify-content: space-between; gap: 15px; align-items: center; }
.dz-orders-v2-line > div { display: grid; gap: 5px; min-width: 0; }
.dz-orders-v2-line strong { font-size: 13px; overflow-wrap: anywhere; }
.dz-orders-v2-line small { color: var(--color-info); font-size: 11px; }
.dz-orders-v2-line > span, .dz-orders-v2-total-line > span:last-child { color: var(--color-foreground); font-size: 12px; overflow-wrap: anywhere; text-align: end; }
.dz-orders-v2-total-line { color: var(--color-info); font-size: 12px; }
.dz-orders-v2-details-trigger:focus-visible { outline: 3px solid var(--color-info-tint-50); outline-offset: 3px; }
@media(max-width: 500px) {
  .dz-orders-v2-line { flex-wrap: wrap; }
  .dz-orders-v2-line > div { flex: 1 1 100%; }
  .dz-orders-v2-line > span { flex: 0 1 auto; margin-inline-start: auto; }
  .dz-orders-v2-total-line > span:last-child { min-width: 0; max-width: 65%; }
  .dz-orders-v2-order-head, .dz-orders-v2-order-bottom { align-items: flex-start; }
}
</style>
