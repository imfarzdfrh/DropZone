// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',

  components: [
    {
      path: '~/components',
      pathPrefix: false,
    },
  ],

  // Do not ship debugging overlays or devtools instrumentation to customers.
  devtools: {
    enabled: process.env.NODE_ENV !== 'production',
  },

  app: {
    head: {
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico?v=dropzone-1' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg?v=dropzone-1' },
      ],
    },
  },

  // Frontend-first: use the demo without a backend. API mode is explicit, never
  // inferred from DATABASE_URL. A remote commerce service can be wired later
  // through the public origin/prefix below without changing storefront pages.
  runtimeConfig: {
    public: {
      commerceCatalogEnabled: process.env.NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED === 'true',
      commerceApiBaseUrl: '', // NUXT_PUBLIC_COMMERCE_API_BASE_URL: public API origin or proxy prefix.
      customerAuthEnabled: false, // NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED=true after DB migration 005 and secure API.
      sandboxCheckoutEnabled: process.env.NUXT_PUBLIC_SANDBOX_CHECKOUT_ENABLED === 'true', // Local disposable DB only; keep false in deployments.
      shippingQuotesEnabled: process.env.NUXT_PUBLIC_SHIPPING_QUOTES_ENABLED === 'true', // Opt-in manual quotes; server has a second private gate.
      shippingPackageProfilesEnabled: process.env.NUXT_PUBLIC_SHIPPING_PACKAGE_PROFILES_ENABLED === 'true', // Opt-in package editor; private server gate remains required.
      siteUrl: '', // Set NUXT_PUBLIC_SITE_URL to verified public HTTPS origin before enabling SEO.
      seoIndexEnabled: false, // Explicit NUXT_PUBLIC_SEO_INDEX_ENABLED=true only after launch approval.
      supportEmail: '', // NUXT_PUBLIC_SUPPORT_EMAIL: verified business mailbox; empty means unavailable.
      socialInstagramUrl: '',
      socialTelegramUrl: '',
      socialYoutubeUrl: '',
      socialDiscordUrl: '',
      socialTwitchUrl: '',
    },
  },

  nitro: {
    esbuild: {
      options: {
        target: 'es2020',
      },
    },
  },

  modules: ['@nuxt/eslint'],

  // Only cross-page styles are global. Large page-specific styles are loaded by
  // their respective route components to keep first-visit CSS smaller.
  css: [
    '~/assets/css/main.css',
    '~/assets/css/store.css',
    '~/assets/css/motion.css',
    '~/assets/css/locale.css',
    '~/assets/css/fa-font.css',
    '~/assets/css/neon.css',
    '~/assets/css/live-catalog.css',
    '~/assets/css/focus-fields.css',
    '~/assets/css/ux-polish.css',
    // The homepage hero is above the fold. Ship its final palette and layout
    // with the initial styles, rather than flashing the older store/neon hero
    // while route-specific CSS is loading.
    '~/assets/css/home-showcase-hero.css',
    '~/assets/css/home-refined-layout.css',
  ],

  vite: {
    plugins: [tailwindcss()],
  },
});
