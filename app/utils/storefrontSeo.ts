/** Launch-safe public storefront SEO: previews and local/demo URLs are not indexable. */
export function verifiedStorefrontOrigin(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return ''
  try {
    const parsed = new URL(value.trim())
    const host = parsed.hostname.toLowerCase()
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password ||
        parsed.pathname !== '/' || parsed.search || parsed.hash ||
        !host.includes('.') || /^\\d{1,3}(\\.\\d{1,3}){3}$/.test(host) ||
        host === 'localhost' || host.endsWith('.localhost') ||
        host.endsWith('.local') || host.endsWith('.test') ||
        host.endsWith('.invalid') || host.endsWith('.example') ||
        host === 'example.com' || host.endsWith('.example.com') ||
        host === '127.0.0.1' || host === '0.0.0.0') return ''
    return parsed.origin
  } catch {
    return ''
  }
}

/** Never unlock public indexing with a domain alone; owner must approve launch. */
export function canIndexStorefront(options: {
  siteUrl: unknown
  seoIndexEnabled: unknown
  liveCatalog: boolean
  faceted?: boolean
}): boolean {
  // Nuxt runtime env overrides can arrive as strings even with a boolean default.
  return String(options.seoIndexEnabled) === 'true' &&
    options.liveCatalog && !options.faceted &&
    !!verifiedStorefrontOrigin(options.siteUrl)
}
