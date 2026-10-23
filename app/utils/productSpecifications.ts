/** The admin editor accepts scalar JSON values without requiring any JSON typing. */
export type SpecificationValue = string | number | boolean | null
export interface SpecificationRow { key: string; value: SpecificationValue }
export interface SpecificationsResult {
  data: Record<string, SpecificationValue>
  error: string | null
}

export function rowsFromSpecifications(values: Record<string, unknown>): SpecificationRow[] {
  const rows: SpecificationRow[] = []
  for (const [key, value] of Object.entries(values)) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
       (typeof value === 'number' && Number.isFinite(value))) {
      rows.push({ key, value })
    }
  }
  return rows
}

export function collectSpecifications(rows: SpecificationRow[]): SpecificationsResult {
  const data: Record<string, SpecificationValue> = {}
  if (rows.length > 35) return { data, error: 'حداکثر ۳۵ ویژگی فنی مجاز است.' }
  for (const row of rows) {
    const key = row.key.trim()
    const value = typeof row.value === 'string' ? row.value.trim() : row.value
    if (!key && value === '') continue
    if (!key || value === '') return { data: {}, error: 'نام و مقدار هر ویژگی فنی را کامل وارد کنید یا آن ردیف را حذف کنید.' }
    if (key.length > 100 || !/^[a-zA-Z0-9_ -]+$/.test(key) ||
       ['__proto__', 'constructor', 'prototype'].includes(key)) {
      return { data: {}, error: 'نام ویژگی باید انگلیسی و شامل حروف، عدد، فاصله، خط تیره یا زیرخط باشد.' }
    }
    if (typeof value === 'string' && value.length > 500) {
      return { data: {}, error: 'مقدار هر ویژگی نمی‌تواند بیشتر از ۵۰۰ کاراکتر باشد.' }
    }
    if (typeof value === 'number' && !Number.isFinite(value)) {
      return { data: {}, error: 'مقدار عددی ویژگی نامعتبر است.' }
    }
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      return { data: {}, error: 'نام ویژگی فنی تکراری است: ' + key }
    }
    Object.defineProperty(data, key, { value, enumerable: true, writable: true, configurable: true })
  }
  if (JSON.stringify(data).length > 5000) return { data: {}, error: 'حجم مشخصات فنی بیش از حد مجاز است.' }
  return { data, error: null }
}
