export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event);
  const path = getRouterParam(event, 'path') ?? '';
  if (!/^(materials|publications)(\/\d+)?(\/(publications|measurements))?(\/\d+)?$/.test(path)) {
    throw createError({ statusCode: 404, statusMessage: 'Маршрут не найден' });
  }
  const target = new URL(path, `${config.apiBase.replace(/\/$/, '')}/`);
  target.search = getRequestURL(event).search;
  return proxyRequest(event, target.toString());
});
