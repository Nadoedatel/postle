export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  devServer: { port: 3000 },
  css: ['~/assets/main.css'],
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
