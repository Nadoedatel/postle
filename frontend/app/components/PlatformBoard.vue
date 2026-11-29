<script setup lang="ts">
import { errorMessage, formatDate, type Material, type Publication, type Measurement } from '~/types/postle';
const props = defineProps<{ materials: Material[] }>();
const emit = defineEmits<{ open: [materialId: number]; create: [] }>();
type Entry = { publication: Publication; material: Material; latest: Measurement | null; failed: boolean };
const entries = ref<Entry[]>([]);
const loading = ref(false);
const error = ref('');
const query = ref('');
let version = 0;
const metrics = [{ key: 'views', label: 'Просмотры' }, { key: 'likes', label: 'Лайки' }, { key: 'comments', label: 'Комментарии' }, { key: 'reposts', label: 'Репосты' }] as const;
const columns = computed(() => {
  const groups = new Map<string, { name: string; entries: Entry[] }>();
  for (const entry of entries.value) {
    const name = entry.publication.namePlatform.trim();
    const key = name.toLocaleLowerCase();
    if (!groups.has(key)) groups.set(key, { name, entries: [] });
    if (`${entry.material.text} ${entry.publication.finalText ?? ''} ${name}`.toLocaleLowerCase().includes(query.value.toLocaleLowerCase())) groups.get(key)!.entries.push(entry);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
});
const totals = computed(() => metrics.map(metric => ({ ...metric, value: entries.value.reduce((sum, entry) => sum + (entry.latest?.[metric.key] ?? 0), 0) })));
const incomplete = computed(() => entries.value.some(entry => entry.failed));
function sum(items: Entry[], key: 'views' | 'likes' | 'comments' | 'reposts') { return items.reduce((total, item) => total + (item.latest?.[key] ?? 0), 0).toLocaleString('ru-RU'); }
async function load() {
  const current = ++version;
  loading.value = true; error.value = ''; entries.value = [];
  try {
    const groups = await Promise.all(props.materials.map(async material => {
      const publications = await $fetch<Publication[]>(`/api/backend/materials/${material.id}/publications`);
      return Promise.all(publications.map(async publication => {
        try {
          const measurements = await $fetch<Measurement[]>(`/api/backend/publications/${publication.id}/measurements`);
          return { publication, material, latest: measurements.at(-1) ?? null, failed: false };
        } catch { return { publication, material, latest: null, failed: true }; }
      }));
    }));
    if (current === version) entries.value = groups.flat().sort((a, b) => Date.parse(b.publication.publishedAt) - Date.parse(a.publication.publishedAt));
  } catch (cause) { if (current === version) error.value = errorMessage(cause); }
  finally { if (current === version) loading.value = false; }
}
watch(() => props.materials, load, { immediate: true });
</script>
<template>
  <section class="board-view" aria-label="Статистика по площадкам" :aria-busy="loading">
    <div class="board-toolbar"><div><span class="eyebrow">ОБЗОР ПУБЛИКАЦИЙ</span><h1>Контент под контролем<span class="pixel-cursor" aria-hidden="true">_</span></h1><p class="muted">Каждая площадка — своя колонка. Каждый пост — свой результат.</p></div><button class="primary" @click="emit('create')">+ Материал</button></div>
    <div v-if="loading" class="board-message" role="status">Загрузка доски…</div>
    <div v-else-if="error" class="error banner" role="alert">{{ error }} <button @click="load">Повторить</button></div>
    <template v-else>
      <div class="overview-stats"><div class="overview-cell"><span>ПУБЛИКАЦИИ</span><strong>{{ entries.length }}</strong></div><div v-for="metric in totals" :key="metric.key" class="overview-cell"><span>{{ metric.label }}</span><strong>{{ incomplete ? '—' : metric.value.toLocaleString('ru-RU') }}</strong></div></div>
      <div v-if="incomplete" class="error banner" role="alert">Часть статистики недоступна. Итоги колонок с ошибками скрыты. <button @click="load">Повторить</button></div>
      <div class="board-filter"><label><span class="sr-only">Поиск по публикациям</span><input v-model="query" name="board-search" type="search" placeholder="Найти публикацию…" /></label><span class="eyebrow">{{ columns.length }} ПЛОЩАДОК / ПОСЛЕДНИЕ ЗАМЕРЫ</span><button @click="load">↻ Обновить</button></div>
      <div v-if="columns.length" class="platform-board" tabindex="0" role="region" aria-label="Колонки площадок, прокрутка по горизонтали">
        <section v-for="(column, index) in columns" :key="column.name" class="platform-column" :style="{ '--platform': ['#bec4ff', '#f9bc78', '#99dbc8', '#e9aed4'][index % 4] }">
          <header class="platform-heading"><span class="platform-symbol" aria-hidden="true">{{ column.name.slice(0, 2).toUpperCase() }}</span><h2>{{ column.name }}</h2><span class="platform-count">{{ column.entries.length }}</span></header>
          <div class="platform-posts"><article v-for="entry in column.entries" :key="entry.publication.id" class="board-post"><header><span class="eyebrow">ПОСТ #{{ entry.publication.id }}</span><span class="post-signal">{{ entry.failed ? 'ОШИБКА' : entry.latest ? 'ЗАМЕР ЕСТЬ' : 'БЕЗ ЗАМЕРОВ' }}</span></header><p class="board-post-text">{{ entry.publication.finalText ?? entry.material.text }}</p><time :datetime="entry.publication.publishedAt">{{ formatDate(entry.publication.publishedAt) }}</time><dl class="post-stats"><div v-for="metric in metrics" :key="metric.key"><dt>{{ metric.label }}</dt><dd>{{ entry.latest ? entry.latest[metric.key].toLocaleString('ru-RU') : '—' }}</dd></div></dl><button class="post-open" @click="emit('open', entry.material.id)">Открыть материал #{{ entry.material.id }} ↗</button></article><p v-if="!column.entries.length" class="muted">Нет совпадений</p></div>
          <footer class="platform-total"><span class="eyebrow">ИТОГО ПО КОЛОНКЕ{{ query ? ' / ПОИСК' : '' }}</span><dl><div v-for="metric in metrics" :key="metric.key"><dt>{{ metric.label }}</dt><dd>{{ column.entries.some(entry => entry.failed) ? '—' : sum(column.entries, metric.key) }}</dd></div></dl><small>Сумма последних замеров каждого поста</small></footer>
        </section>
      </div>
      <div v-else class="empty-state"><span class="empty-icon" aria-hidden="true">[ + ]</span><h2>Первый пост — начало истории</h2><p>Создайте материал и добавьте публикацию.<br />Площадка появится на доске автоматически.</p><button class="primary" @click="emit('create')">Создать материал</button></div>
    </template>
  </section>
</template>
