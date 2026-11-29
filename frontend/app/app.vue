<script setup lang="ts">
import { errorMessage, type Material, type Publication } from '~/types/postle';
const { data: materials, status, error: loadError, refresh } = await useFetch<Material[]>('/api/backend/materials', { default: () => [] });
const view = ref<'board' | 'materials'>('board');
function openMaterial(id: number) { selectedId.value = id; view.value = 'materials'; }
function newMaterial() { view.value = 'materials'; editor.value = 'new'; }
const selectedId = ref<number | null>(null);
const selected = computed(() => materials.value.find(item => item.id === selectedId.value));
const publications = ref<Publication[]>([]);
const loading = ref(false);
const error = ref('');
const editor = ref<'new' | 'edit' | null>(null);
const publicationEditor = ref(false);
const query = ref('');
const confirming = ref(false);
const deleting = ref(false);
const deleteError = ref('');
let version = 0;
const filtered = computed(() => materials.value.filter(item => item.text.toLowerCase().includes(query.value.toLowerCase())));
watch(materials, items => { if (!items.some(item => item.id === selectedId.value)) selectedId.value = items[0]?.id ?? null; }, { immediate: true });
async function loadPublications() {
  const current = ++version;
  publications.value = []; error.value = '';
  if (selectedId.value === null) { loading.value = false; return; }
  loading.value = true;
  try {
    const result = await $fetch<Publication[]>(`/api/backend/materials/${selectedId.value}/publications`);
    if (current === version) publications.value = result;
  } catch (cause) { if (current === version) error.value = errorMessage(cause); }
  finally { if (current === version) loading.value = false; }
}
watch(selectedId, () => { editor.value = null; publicationEditor.value = false; confirming.value = false; loadPublications(); }, { immediate: true });
async function materialSaved() { editor.value = null; await refresh(); }
async function publicationSaved() { publicationEditor.value = false; await loadPublications(); }
async function removeMaterial() {
  if (!selected.value || deleting.value) return;
  deleting.value = true; deleteError.value = '';
  try { await $fetch(`/api/backend/materials/${selected.value.id}`, { method: 'DELETE' }); confirming.value = false; await refresh(); }
  catch { deleteError.value = 'Не удалось удалить материал. Сначала удалите связанные публикации и повторите.'; }
  finally { deleting.value = false; }
}
</script>
<template>
  <NuxtRouteAnnouncer />
  <a class="skip-link" href="#workspace">К содержимому</a>
  <div class="app-shell">
    <header class="topbar"><a class="brand" href="/" aria-label="Postle — главная"><span class="brand-mark">P</span>POSTLE<span class="brand-version">/ 01</span></a><nav aria-label="Разделы"><button :class="{ active: view === 'board' }" :aria-pressed="view === 'board'" @click="view = 'board'">▦ Доска</button><button :class="{ active: view === 'materials' }" :aria-pressed="view === 'materials'" @click="view = 'materials'">▤ Материалы <span class="badge">{{ materials.length }}</span></button></nav><span class="topbar-note">ТВОЙ КОНТЕНТ. ТВОИ ЦИФРЫ.</span></header>
    <main id="workspace">
      <PlatformBoard v-if="view === 'board' && !loadError && status !== 'pending'" :materials="materials" @open="openMaterial" @create="newMaterial" />
      <header v-if="view === 'materials'" class="page-header"><div><span class="eyebrow">ВАШ КОНТЕНТ</span><h1>Материалы</h1><p class="muted">Идеи, публикации и цифры, которые за ними стоят.</p></div><button class="primary" @click="editor = 'new'">+ Новый материал</button></header>
      <div v-if="loadError" role="alert" class="error banner">Не удалось загрузить материалы. <button @click="refresh()">Повторить</button></div><p v-else-if="status === 'pending'" role="status">Загружаем материалы…</p>
      <div v-if="view === 'materials'" class="workspace-grid">
        <section class="material-list" aria-label="Список материалов"><label><span class="sr-only">Поиск материалов</span><input v-model="query" type="search" placeholder="Поиск по тексту…" /></label><p class="list-count">{{ filtered.length }} материалов</p><button v-for="item in filtered" :key="item.id" class="material-item" :class="{ active: item.id === selectedId }" :aria-pressed="item.id === selectedId" @click="selectedId = item.id"><span class="eyebrow">МАТЕРИАЛ #{{ item.id }}</span><span class="material-preview">{{ item.text }}</span><span class="item-footer">Открыть материал ↗</span></button><p v-if="!filtered.length && status !== 'pending'" class="muted small">{{ query ? 'Ничего не найдено' : 'Здесь появятся ваши материалы' }}</p></section>
        <section class="detail" aria-label="Выбранный материал" :aria-busy="loading">
          <RecordEditor v-if="editor" :key="`${editor}-${selectedId}`" kind="material" :endpoint="editor === 'edit' && selected ? `/api/backend/materials/${selected.id}` : '/api/backend/materials'" :record="editor === 'edit' ? selected : undefined" @saved="materialSaved" @cancel="editor = null" />
          <template v-else-if="selected"><div class="detail-heading"><span class="eyebrow">МАТЕРИАЛ #{{ selected.id }}</span><div class="actions"><button @click="editor = 'edit'">Изменить</button><button class="danger-text" @click="confirming = true; deleteError = ''">Удалить</button></div></div><h2 class="material-title">{{ selected.text.split('\n')[0] }}</h2><p class="material-text">{{ selected.text }}</p><div v-if="confirming" class="confirmation"><p>Удалить материал? Действие нельзя отменить.</p><p v-if="deleteError" role="alert" class="error">{{ deleteError }}</p><div class="actions"><button class="danger" :disabled="deleting" @click="removeMaterial">Удалить</button><button :disabled="deleting" @click="confirming = false">Отмена</button></div></div>
          <div class="publications-heading"><div><h2>Публикации <span class="muted">{{ publications.length }}</span></h2><p class="muted small">Где вышел материал и как его приняли</p></div><button @click="publicationEditor = !publicationEditor">+ Публикация</button></div><RecordEditor v-if="publicationEditor" kind="publication" :endpoint="`/api/backend/materials/${selected.id}/publications`" @saved="publicationSaved" @cancel="publicationEditor = false" /><p v-if="loading" role="status">Загружаем публикации…</p><div v-else-if="error" role="alert" class="error">{{ error }} <button @click="loadPublications">Повторить</button></div><template v-else><PublicationCard v-for="publication in publications" :key="publication.id" :publication="publication" @changed="loadPublications" /><div v-if="!publications.length && !publicationEditor" class="empty-state"><span class="empty-icon" aria-hidden="true">↗</span><h3>Материал готов к выходу</h3><p>Добавьте площадку и дату публикации.<br />Затем запишите первые результаты.</p><button @click="publicationEditor = true">Добавить публикацию</button></div></template></template>
          <div v-else class="empty-state"><span class="empty-icon" aria-hidden="true">✎</span><h2>Всё начинается с идеи</h2><p>Сохраните первый текст и начните вести историю публикаций.</p><button class="primary" @click="editor = 'new'">Создать материал</button></div>
        </section>
      </div>
    </main>
  </div>
</template>
