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

  modules: ['@nuxt/eslint'],

  css: ['~/assets/css/main.css', '~/assets/css/store.css', '~/assets/css/motion.css', '~/assets/css/locale.css', '~/assets/css/setup-studio.css', '~/assets/css/setup-product-focus.css', '~/assets/css/setup-brand-filter.css', '~/assets/css/hot-deals.css', '~/assets/css/fa-font.css', '~/assets/css/neon.css'],

  vite: {
    plugins: [tailwindcss()],
  },
});
