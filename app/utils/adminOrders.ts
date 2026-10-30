export const adminOrderLabels: Record<string, string> = {
  pending_payment: 'در انتظار تأیید پرداخت',
  paid: 'ثبت‌شده به‌عنوان پرداخت‌شده',
  fulfilling: 'در حال آماده‌سازی',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده',
  cancelled: 'لغوشده',
  refunded: 'بازپرداخت‌شده',
}

export interface AdminOrderRow {
  id: string
  order_number: string
  status: string
  total_toman: string
  created_at: string
  customer_name: string | null
  customer_email: string | null
  item_count: number
}
export interface AdminOrderListResponse {
  data: AdminOrderRow[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
  readOnly: true
  amountUnit: 'toman'
  currency: 'IRT'
}
export interface AdminOrderDetailResponse {
  data: {
    id: string
    order_number: string
    status: string
    subtotal_toman: string
    shipping_toman: string
    discount_toman: string
    total_toman: string
    created_at: string
    updated_at: string
    customer: { name: string | null; email: string | null; phone: string | null }
    items: {
      sku: string
      title: string
      quantity: number
      unit_price_toman: string
      line_total_toman: string
    }[]
  }
  readOnly: true
  amountUnit: 'toman'
  currency: 'IRT'
}
export function adminToman(value: string): string {
  try { return BigInt(value).toLocaleString('fa-IR') + ' تومان' }
  catch { return '—' }
}
export function adminOrderDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—'
    : date.toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' })
}
