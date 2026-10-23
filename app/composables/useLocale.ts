import { faTranslations } from '~/i18n/fa';

export type SiteLocale = 'en' | 'fa';

/**
 * A cookie keeps SSR and hydration in the same language. useState makes the
 * language reactive across all pages/components without a reload.
 * Existing routes and query parameters stay unchanged on locale switches.
 */
export function useLocale() {
  const route = useRoute();
  const routeLocale = (): SiteLocale | null =>
    route.path.startsWith('/fa/product/') ? 'fa' : route.path.startsWith('/product/') ? 'en' : null;
  const cookie = useCookie<SiteLocale>('dropzone-locale', {
    default: () => 'en',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  const locale = useState<SiteLocale>('dropzone-site-locale', () =>
    routeLocale() || (cookie.value === 'fa' ? 'fa' : 'en'),
  );
  watch(() => route.path, () => {
    const requested = routeLocale();
    if (requested) { locale.value = requested; cookie.value = requested; }
  }, { immediate: true });
  const direction = computed(() => (locale.value === 'fa' ? 'rtl' : 'ltr'));
  const t = (source: string | null | undefined): string => {
    if (!source) return '';
    if (locale.value !== 'fa') return source;
    return faTranslations[source] ?? (source.includes(' · ')
      ? source.split(' · ').map((part) => faTranslations[part] ?? part).join(' · ')
      : source);
  };
  function setLocale(value: SiteLocale) {
    if (value !== 'fa' && value !== 'en') return;
    locale.value = value;
    cookie.value = value;
  }
  const dateLocale = computed(() => (locale.value === 'fa' ? 'fa-IR' : 'en-US'));
  function date(value: string | number | Date, options?: Intl.DateTimeFormatOptions) {
    return new Intl.DateTimeFormat(dateLocale.value, options).format(new Date(value));
  }
  return { locale, direction, t, date, setLocale };
}
