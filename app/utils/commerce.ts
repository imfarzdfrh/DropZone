import { formatLocalizedNumber } from './numberFormat.ts'

/** No float math or currency conversion: PostgreSQL sends integer TOMAN strings. */
export function formatToman(amount: string | null | undefined, language: 'fa' | 'en' = 'fa'): string {
  if (!amount || !/^[0-9]+$/.test(amount)) return language === 'fa' ? 'قیمت نامشخص' : 'Price unavailable'
  try {
    return formatLocalizedNumber(BigInt(amount), language)
  } catch {
    return language === 'fa' ? 'قیمت نامشخص' : 'Price unavailable'
  }
}

export function isValidDiscount(listPrice: string, salePrice: string | null | undefined): boolean {
  return !!salePrice && /^[0-9]+$/.test(listPrice) && /^[0-9]+$/.test(salePrice) &&
    BigInt(salePrice) < BigInt(listPrice)
}

/** Display-only discount total. The server remains the source of all payable amounts. */
export function cartDiscountToman(lines: readonly {
  regular_price_toman: string
  unit_price_toman: string
  quantity: number
}[]): string {
  return lines.reduce((total, line) => {
    const regular = BigInt(line.regular_price_toman)
    const price = BigInt(line.unit_price_toman)
    return total + (regular > price ? (regular - price) * BigInt(line.quantity) : 0n)
  }, 0n).toString()
}

/** Select the first lowest-priced available SKU, preserving stable tie order.
 * The cart API must still revalidate availability and price before persistence. */
export function cheapestAvailableVariant<T extends {
  available_units: number
  price_toman: string
  sale_price_toman: string | null
}>(variants: readonly T[]): T | undefined {
  let cheapest: T | undefined
  let lowest: bigint | undefined
  for (const variant of variants) {
    if (!(variant.available_units > 0)) continue
    const price = BigInt(variant.sale_price_toman || variant.price_toman)
    if (lowest === undefined || price < lowest) {
      lowest = price
      cheapest = variant
    }
  }
  return cheapest
}
