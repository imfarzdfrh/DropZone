/** No float math or currency conversion: PostgreSQL sends integer TOMAN strings. */
export function formatToman(amount: string | null | undefined, language: 'fa' | 'en' = 'fa'): string {
  if (!amount || !/^[0-9]+$/.test(amount)) return language === 'fa' ? 'قیمت نامشخص' : 'Price unavailable'
  try {
    return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(BigInt(amount))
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
