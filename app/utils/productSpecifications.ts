/** Editable key/value specifications; administrators never need to type JSON. */
export interface SpecificationRow { key: string; value: string }
export interface SpecificationsResult {
  data: Record<string, string>
  error: string | null
}
export function collectSpecifications(rows: SpecificationRow[]): SpecificationsResult {
  const data: Record<string, string> = {}
  if (rows.length > 35) return { data, error: 'حداکثر ۳۵ ویژگی فنی مجاز است.' }
  for (const row of rows) {
    const key = row.key.trim()
    const value = row.value.trim()
    if (!key && !value) continue
    if (!key || !value) return { data: {}, error: 'نام و مقدار هر ویژگی فنی را کامل وارد کنید یا آن ردیف را حذف کنید.' }
    if (key.length > 100 || !/^[a-zA-Z0-9_ -]+$/.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key)) {
      return { data: {}, error: 'نام ویژگی باید انگلیسی و شامل حروف، عدد، فاصله، خط تیره یا زیرخط باشد.' }
    }
    if (value.length > 500) return { data: {}, error: 'مقدار هر ویژگی نمی‌تواند بیشتر از ۵۰۰ کاراکتر باشد.' }
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      return { data: {}, error: 'نام ویژگی فنی تکراری است: ' + key }
    }
    data[key] = value
  }
  if (JSON.stringify(data).length > 5000) return { data: {}, error: 'حجم مشخصات فنی بیش از حد مجاز است.' }
  return { data, error: null }
}
