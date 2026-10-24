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

  devtools: {
    enabled: true,
  },

  app: {
    head: {
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico?v=dropzone-1' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg?v=dropzone-1' },
      ],
    },
  },

  // Auto-enable the database-backed catalog when DATABASE_URL is configured.
  // Set NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED=false to preview the legacy demo.
  runtimeConfig: {
    public: {
      commerceCatalogEnabled: Boolean(process.env.DATABASE_URL) && process.env.NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED !== 'false',
      siteUrl: '', // Set NUXT_PUBLIC_SITE_URL to verified public HTTPS origin before enabling SEO.
      supportEmail: '', // Set NUXT_PUBLIC_SUPPORT_EMAIL to a verified support inbox.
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
    '~/assets/css/product-detail.css',
    '~/assets/css/focus-fields.css',
  ],

  vite: {
    plugins: [tailwindcss()],
  },
});
