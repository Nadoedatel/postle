<script setup lang="ts">
import { errorMessage, formatDate, type Publication, type Measurement } from '~/types/postle';
const props = defineProps<{ publication: Publication }>();
const emit = defineEmits<{ changed: [] }>();
const endpoint = computed(() => `/api/backend/publications/${props.publication.id}/measurements`);
const { data: measurements, status, error: loadError, refresh } = await useFetch<Measurement[]>(endpoint, { default: () => [] });
const editing = ref(false);
const editor = ref<Measurement | 'new' | null>(null);
const confirming = ref<number | 'publication' | null>(null);
const busy = ref(false);
const error = ref('');
const expanded = ref(false);
const latest = computed(() => measurements.value.at(-1));
const publicationEndpoint = computed(() => `/api/backend/materials/${props.publication.materialId}/publications/${props.publication.id}`);
async function remove() {
  if (busy.value || confirming.value === null) return;
  busy.value = true; error.value = '';
  const target = confirming.value;
  try {
    await $fetch(target === 'publication' ? publicationEndpoint.value : `${endpoint.value}/${target}`, { method: 'DELETE' });
    confirming.value = null;
    if (target === 'publication') emit('changed');
    else await refresh();
  } catch (cause) { error.value = errorMessage(cause); }
  finally { busy.value = false; }
}
async function savedMeasurement() { editor.value = null; await refresh(); }
</script>
<template>
  <article class="publication-card">
    <header class="card-heading"><div><span class="eyebrow">ПУБЛИКАЦИЯ #{{ publication.id }}</span><h3>{{ publication.namePlatform }}</h3><p class="muted">{{ formatDate(publication.publishedAt) }}</p></div><div class="actions"><button @click="editing = !editing">Редактировать</button><button class="danger-text" @click="confirming = 'publication'; error = ''">Удалить</button></div></header>
    <RecordEditor v-if="editing" kind="publication" :endpoint="publicationEndpoint" :record="publication" @cancel="editing = false" @saved="editing = false; emit('changed')" />
    <p v-if="publication.finalText" class="post-text">{{ publication.finalText }}</p>
    <div class="metrics"><div v-for="metric in ([['views', 'Просмотры'], ['likes', 'Лайки'], ['comments', 'Комментарии'], ['reposts', 'Репосты']] as const)" :key="metric[0]"><strong>{{ latest ? latest[metric[0]].toLocaleString('ru-RU') : '—' }}</strong><span>{{ metric[1] }}</span></div></div>
    <p v-if="latest" class="muted small">Последний замер: {{ formatDate(latest.measuredAt) }}</p>
    <p v-else-if="status === 'pending'" role="status">Загружаем статистику…</p>
    <p v-else-if="!loadError" class="muted small">Добавьте первый замер, чтобы отслеживать результат.</p>
    <div v-if="loadError" role="alert" class="error">Не удалось загрузить замеры. <button @click="refresh()">Повторить</button></div>
    <div class="actions section-actions"><button class="primary" @click="editor = 'new'">+ Добавить замер</button><button :aria-expanded="expanded" @click="expanded = !expanded">{{ expanded ? 'Скрыть историю' : `История замеров (${measurements.length})` }}</button></div>
    <RecordEditor v-if="editor" :key="editor === 'new' ? 'new' : editor.id" kind="measurement" :endpoint="editor === 'new' ? endpoint : `${endpoint}/${editor.id}`" :record="editor === 'new' ? undefined : editor" @cancel="editor = null" @saved="savedMeasurement" />
    <div v-if="expanded && measurements.length" class="table-scroll" tabindex="0" role="region" aria-label="История замеров"><table><caption class="sr-only">История статистики {{ publication.namePlatform }}</caption><thead><tr><th scope="col">Дата</th><th scope="col">Просмотры</th><th scope="col">Лайки</th><th scope="col">Комментарии</th><th scope="col">Репосты</th><th scope="col">Действия</th></tr></thead><tbody><tr v-for="item in [...measurements].reverse()" :key="item.id"><td>{{ formatDate(item.measuredAt) }}</td><td>{{ item.views }}</td><td>{{ item.likes }}</td><td>{{ item.comments }}</td><td>{{ item.reposts }}</td><td><div class="actions"><button @click="editor = item">Изменить</button><button class="danger-text" @click="confirming = item.id; error = ''">Удалить</button></div></td></tr></tbody></table></div>
    <div v-if="confirming !== null" class="confirmation" role="group" aria-label="Подтверждение удаления"><p>{{ confirming === 'publication' ? 'Удалить публикацию? Сначала нужно удалить её замеры.' : 'Удалить этот замер? Действие нельзя отменить.' }}</p><p v-if="error" role="alert" class="error">{{ error }}</p><div class="actions"><button class="danger" :disabled="busy" @click="remove">{{ busy ? 'Удаляем…' : 'Удалить' }}</button><button :disabled="busy" @click="confirming = null">Отмена</button></div></div>
  </article>
</template>
