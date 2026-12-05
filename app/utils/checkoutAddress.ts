export interface DeliveryAddress {
  recipient_name: string
  phone: string
  province: string
  city: string
  address: string
  postal_code: string
  delivery_note: string
}

const normalizedDigits = (value: string) => value.replace(/[۰-۹٠-٩]/g, digit => {
  const faDigits = '۰۱۲۳۴۵۶۷۸۹'
  const arDigits = '٠١٢٣٤٥٦٧٨٩'
  const index = faDigits.indexOf(digit)
  return String(index >= 0 ? index : arDigits.indexOf(digit))
})

/** Preserve the sandbox payload contract. This is client-side UX validation only. */
export function normalizeDeliveryAddress(address: DeliveryAddress) {
  return {
    recipient_name: address.recipient_name.trim(),
    phone: normalizedDigits(address.phone).replace(/[()\s-]/g, ''),
    province: address.province.trim(),
    city: address.city.trim(),
    address: address.address.trim(),
    postal_code: normalizedDigits(address.postal_code).replace(/[\s-]/g, '') || null,
    delivery_note: address.delivery_note.trim() || null,
  }
}

export function validDeliveryAddress(address: ReturnType<typeof normalizeDeliveryAddress>): boolean {
  return address.recipient_name.length >= 2 &&
    /^\+?[0-9]{8,16}$/.test(address.phone) &&
    address.province.length >= 2 &&
    address.city.length >= 2 &&
    address.address.length >= 8 &&
    (!address.postal_code || /^[0-9]{5,12}$/.test(address.postal_code))
}
