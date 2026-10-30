/** Customer-only read-only order snapshots; all amounts are exact integer strings in toman. */
export type CustomerOrderStatus =
  | 'pending_payment' | 'paid' | 'fulfilling' | 'shipped'
  | 'delivered' | 'cancelled' | 'refunded'

export interface CustomerOrderLine {
  sku: string
  title: string
  quantity: number
  unit_price_toman: string
  line_total_toman: string
}

export interface CustomerOrder {
  id: string
  order_number: string
  status: CustomerOrderStatus
  subtotal_toman: string
  shipping_toman: string
  discount_toman: string
  total_toman: string
  created_at: string
  updated_at: string
  items: CustomerOrderLine[]
}

export interface CustomerOrdersResponse {
  data: CustomerOrder[]
  summary: { total: number; in_progress: number; completed: number }
  pagination: { page: number; limit: number; total: number; totalPages: number }
  amountUnit: 'toman'
  currency: 'IRT'
  checkoutEnabled: false
}
