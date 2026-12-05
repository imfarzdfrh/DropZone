/** Two fixed locale formatters; no user data or formatted values are cached. */
const integerFormatters = {
  fa: new Intl.NumberFormat('fa-IR'),
  en: new Intl.NumberFormat('en-US'),
};

export function formatLocalizedNumber(value: number | bigint, language: 'fa' | 'en'): string {
  return integerFormatters[language === 'fa' ? 'fa' : 'en'].format(value);
}
