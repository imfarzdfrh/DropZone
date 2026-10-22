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
