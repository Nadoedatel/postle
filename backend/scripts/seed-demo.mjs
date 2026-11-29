// Adds demo records through the local API. Re-running fills missing records without changing existing ones.
const base = process.env.POSTLE_DEMO_API ?? 'http://localhost:3001';
async function request(path, body) {
  const response = await fetch(`${base}${path}`, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${response.status} ${path}: ${await response.text()}`);
  return response.json();
}
const demos = [
  { title: 'Как я учу backend на своём проекте', text: 'Разобрал путь запроса: контроллер → сервис → Prisma → база. Сегодня добавил публикации и замеры статистики. Следующий шаг — увидеть, какие тексты лучше работают на разных площадках.', platforms: ['Telegram', 'LinkedIn', 'Threads'] },
  { title: 'Один материал — три разных подачи', text: 'В Telegram делюсь подробностями, в LinkedIn собираю выводы, а в Threads оставляю короткую мысль для обсуждения. Основа одна, но формат и отклик отличаются.', platforms: ['Telegram', 'LinkedIn', 'Threads'] },
  { title: 'Почему пустой список — нормальный ответ', text: 'Отсутствие публикаций ещё не означает поломку приложения. Важно отличать пустой результат от ошибки базы и давать клиенту понятный ответ.', platforms: ['Telegram', 'LinkedIn'] },
  { title: 'Недельный эксперимент с контентом', text: 'Публикую в разное время и записываю результаты через час, сутки и три дня. Сравниваю последние показатели, не складывая повторные замеры одного поста.', platforms: ['Telegram', 'Threads'] },
  { title: 'Черновик: что помогло разобраться в Prisma', text: 'Идея для следующего поста: показать разницу между id публикации и materialId на конкретном запросе. Пока материал не опубликован.', platforms: [] },
];
const existing = await request('/materials');
let createdMaterials = 0, createdPublications = 0, createdMeasurements = 0;
for (const [index, demo] of demos.entries()) {
  const text = `[ДЕМО] ${demo.title}\n\n${demo.text}`;
  let material = existing.find(item => item.text === text);
  if (!material) { material = await request('/materials', { text }); createdMaterials++; }
  const publications = await request(`/materials/${material.id}/publications`);
  for (const [platformIndex, namePlatform] of demo.platforms.entries()) {
    const finalText = `[ДЕМО] ${demo.title}\n\n${demo.text}${namePlatform === 'Threads' ? '\n\nА как у вас?' : ''}`;
    let publication = publications.find(item => item.namePlatform === namePlatform && item.finalText === finalText);
    const start = Date.UTC(2026, 10, 23 + index, 9 + platformIndex);
    if (!publication) {
      publication = await request(`/materials/${material.id}/publications`, { namePlatform, publishedAt: new Date(start).toISOString(), finalText });
      createdPublications++;
    }
    const measurements = await request(`/publications/${publication.id}/measurements`);
    // One post intentionally has no measurements to show the empty state.
    if (index === 3 && namePlatform === 'Threads') continue;
    for (const [step, hours] of [1, 24, 48].entries()) {
      const measuredAt = new Date(start + hours * 3600000).toISOString();
      if (measurements.some(item => item.measuredAt === measuredAt)) continue;
      const factor = (index + 1) * (platformIndex + 2) * (step + 1);
      await request(`/publications/${publication.id}/measurements`, {
        measuredAt, views: factor * 137 + 80, likes: factor * 9 + 3,
        comments: factor * 2, reposts: factor + 1,
      });
      createdMeasurements++;
    }
  }
}
console.log(JSON.stringify({ createdMaterials, createdPublications, createdMeasurements }));
