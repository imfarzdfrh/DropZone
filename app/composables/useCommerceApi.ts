import { commerceApiUrl, commerceMediaUrl } from '~/utils/commerceApiUrl';

/**
 * Sole frontend entry point for constructing commerce API and media URLs.
 * The demo storefront never needs the service; API mode is an explicit opt-in.
 * Existing response DTOs remain declared in ~/types/commerce.ts.
 */
export function useCommerceApi() {
  const config = useRuntimeConfig().public;
  const enabled = String(config.commerceCatalogEnabled) === 'true';
  const baseUrl = String(config.commerceApiBaseUrl || '');
  return {
    enabled,
    fetch: $fetch.create({ credentials: 'include' }),
    endpoint: (path: string) => commerceApiUrl(path, baseUrl),
    mediaUrl: (value: string | null | undefined) => commerceMediaUrl(value, baseUrl),
  };
}
