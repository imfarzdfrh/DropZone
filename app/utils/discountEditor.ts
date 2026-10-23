/** Percent editing is advisory UI only; PostgreSQL sale_price_toman is authoritative. */
export function priceFromPercent(price: string, percent: number): string | null {
  if (!/^(0|[1-9][0-9]{0,12})$/.test(price) || BigInt(price) <= 0n ||
    !Number.isInteger(percent) || percent < 1 || percent > 99) return null
  return (BigInt(price) * BigInt(100 - percent) / 100n).toString()
}
export function percentFromPrice(regular: string, sale: string | null): number | null {
  if (!sale || !/^\d+$/.test(regular) || !/^\d+$/.test(sale) || BigInt(regular) <= 0n) return null
  if (BigInt(sale) >= BigInt(regular)) return null
  return Number((BigInt(regular) - BigInt(sale)) * 100n / BigInt(regular))
}
