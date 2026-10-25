/**
 * Public, frontend-only endpoint resolver.
 * Keep the v1 contract in one place when the commerce API moves to another host.
 * Base URL is a public origin/prefix (never a secret or a database connection string).
 */
export function commerceApiUrl(path: string, publicBaseUrl = ''): string {
  if (!/^\/api\/v1(?:\/|$)/.test(path)) {
    throw new Error('Commerce API paths must start with /api/v1');
  }

  const base = publicBaseUrl.trim().replace(/\/+$/, '');
  if (!base) return path;

  // A same-origin reverse-proxy prefix is also supported, e.g. /commerce.
  if (base.startsWith('/') && !base.startsWith('//')) {
    if (/[?#]/.test(base)) throw new Error('Commerce API prefix cannot include a query or fragment');
    return base + path;
  }

  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new Error('Commerce API base URL must be an HTTP(S) origin or a relative prefix');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username || url.password || url.search || url.hash
  ) {
    throw new Error('Invalid public commerce API base URL');
  }
  return url.origin + url.pathname.replace(/\/+$/, '') + path;
}

/** Keep CDN URLs and local demo assets unchanged; relocate API-hosted images. */
export function commerceMediaUrl(value: string | null | undefined, publicBaseUrl = ''): string {
  if (!value) return '';
  return /^\/api\/v1(?:\/|$)/.test(value)
    ? commerceApiUrl(value, publicBaseUrl)
    : value;
}
