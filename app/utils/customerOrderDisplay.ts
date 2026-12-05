import { formatLocalizedNumber } from './numberFormat.ts';

const labels: Record<string, [string, string]> = {
  pending_payment: ['Awaiting payment', 'در انتظار پرداخت'],
  paid: ['Paid', 'پرداخت‌شده'],
  fulfilling: ['Preparing', 'در حال آماده‌سازی'],
  shipped: ['Shipped', 'ارسال‌شده'],
  delivered: ['Delivered', 'تحویل‌شده'],
  cancelled: ['Cancelled', 'لغوشده'],
  refunded: ['Refunded', 'بازپرداخت‌شده'],
};

export function customerOrderStatusText(status: string, locale: 'fa' | 'en'): string {
  const label = Object.prototype.hasOwnProperty.call(labels, status) ? labels[status]! : ['Unknown', 'نامشخص'];
  return label[locale === 'fa' ? 1 : 0]!;
}

export function formatCustomerOrderAmount(value: string, locale: 'fa' | 'en'): string {
  try {
    return formatLocalizedNumber(BigInt(value), locale);
  } catch {
    return '—';
  }
}
