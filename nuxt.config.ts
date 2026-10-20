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

  runtimeConfig: {
    public: { siteUrl: '', catalogMode: 'demo' }, // NUXT_PUBLIC_SITE_URL, configured only on the public production deployment
  },

  devtools: {
    enabled: true,
  },

  modules: ['@nuxt/eslint'],

  css: ['~/assets/css/main.css', '~/assets/css/store.css', '~/assets/css/motion.css', '~/assets/css/locale.css', '~/assets/css/setup-studio.css', '~/assets/css/setup-product-focus.css'],

  vite: {
    plugins: [tailwindcss()],
  },
});
