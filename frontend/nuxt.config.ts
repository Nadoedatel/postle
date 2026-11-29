export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  modules: ['@nuxt/eslint'],
  devtools: { enabled: true },
  devServer: { port: 3000 },
  css: [
    '@fontsource/press-start-2p/400.css',
    '@fontsource/tiny5/400.css',
    '~/assets/main.css',
    '~/assets/typography.css',
  ],
  runtimeConfig: {
    apiBase: 'http://localhost:3001',
  },
  app: {
    head: {
      title: 'Postle — материалы и аналитика',
      htmlAttrs: { lang: 'ru' },
      meta: [{ name: 'description', content: 'Материалы, публикации и статистика вашего блога.' }],
    },
  },
});
