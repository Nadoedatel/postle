<script setup lang="ts">
import { ACTION_LABELS } from '~/constants/texts';
import { PanelsTopLeft, Files, Plus } from '@lucide/vue';
import type { Material } from '~/types/postle';
const {
  data: materials,
  status,
  error: loadError,
  refresh,
} = await useFetch<Material[]>('/api/backend/materials', { default: () => [] });
const view = ref<'board' | 'materials'>('board');
function openMaterial(id: number) {
  selectedId.value = id;
  view.value = 'materials';
}
function newMaterial() {
  view.value = 'materials';
  editor.value = 'new';
}
const selectedId = ref<number | null>(null);
const selected = computed(() => materials.value.find((item) => item.id === selectedId.value));
const editor = ref<'new' | 'edit' | null>(null);
const confirming = ref(false);
const deleting = ref(false);
const deleteError = ref('');
watch(
  materials,
  (items) => {
    if (!items.some((item) => item.id === selectedId.value))
      selectedId.value = items[0]?.id ?? null;
  },
  { immediate: true },
);
watch(
  selectedId,
  () => {
    editor.value = null;
    confirming.value = false;
  },
  { immediate: true },
);
async function materialSaved() {
  editor.value = null;
  await refresh();
}
async function removeMaterial() {
  if (!selected.value || deleting.value) return;
  deleting.value = true;
  deleteError.value = '';
  try {
    await $fetch(`/api/backend/materials/${selected.value.id}`, { method: 'DELETE' });
    confirming.value = false;
    await refresh();
  } catch {
    deleteError.value =
      'Не удалось удалить материал. Сначала удалите связанные публикации и повторите.';
  } finally {
    deleting.value = false;
  }
}
</script>
<template>
  <a
    class="skip-link"
    href="#workspace"
  >
    К содержимому
  </a>
  <div class="app-shell">
    <header class="topbar">
      <a
        class="brand"
        href="/"
        aria-label="Postle — главная"
      >
        <span class="brand-mark">P</span>
        POSTLE
        <span class="brand-version">/ 01</span>
      </a>
      <nav aria-label="Разделы">
        <button
          :class="{ active: view === 'board' }"
          :aria-pressed="view === 'board'"
          @click="view = 'board'"
        >
          <PanelsTopLeft />
          Доска
        </button>
        <button
          :class="{ active: view === 'materials' }"
          :aria-pressed="view === 'materials'"
          @click="view = 'materials'"
        >
          <Files />
          Материалы
          <span class="badge">{{ materials.length }}</span>
        </button>
      </nav>
    </header>
    <main id="workspace">
      <PlatformBoard
        v-if="view === 'board' && !loadError && status !== 'pending'"
        :materials="materials"
        @open="openMaterial"
        @create="newMaterial"
      />
      <header
        v-if="view === 'materials'"
        class="page-header"
      >
        <div>
          <span class="eyebrow">ВАШ КОНТЕНТ</span>
          <h1>Материалы</h1>
          <p class="muted">Идеи, публикации и цифры, которые за ними стоят.</p>
        </div>
        <button
          class="primary"
          @click="editor = 'new'"
        >
          <Plus />
          Новый материал
        </button>
      </header>
      <div
        v-if="loadError"
        role="alert"
        class="error banner"
      >
        Не удалось загрузить материалы.
        <button @click="refresh()">{{ ACTION_LABELS.RETRY }}</button>
      </div>
      <p
        v-else-if="status === 'pending'"
        role="status"
      >
        Загружаем материалы…
      </p>
      <div
        v-if="view === 'materials'"
        class="workspace-grid"
      >
        <MaterialList
          :materials="materials"
          :selected-id="selectedId"
          :pending="status === 'pending'"
          @select="selectedId = $event"
        />
        <section
          class="detail"
          aria-label="Выбранный материал"
        >
          <RecordEditor
            v-if="editor"
            :key="`${editor}-${selectedId}`"
            kind="material"
            :endpoint="
              editor === 'edit' && selected
                ? `/api/backend/materials/${selected.id}`
                : '/api/backend/materials'
            "
            :record="editor === 'edit' ? selected : undefined"
            @saved="materialSaved"
            @cancel="editor = null"
          />
          <template v-else-if="selected">
            <div class="detail-heading">
              <span class="eyebrow">МАТЕРИАЛ #{{ selected.id }}</span>
              <div class="actions">
                <button @click="editor = 'edit'">{{ ACTION_LABELS.CHANGE }}</button>
                <button
                  class="danger-text"
                  @click="
                    confirming = true;
                    deleteError = '';
                  "
                >
                  {{ ACTION_LABELS.DELETE }}
                </button>
              </div>
            </div>
            <h2 class="material-title">{{ selected.text.split('\n')[0] }}</h2>
            <p class="material-text">{{ selected.text }}</p>
            <div
              v-if="confirming"
              class="confirmation"
            >
              <p>Удалить материал? Действие нельзя отменить.</p>
              <p
                v-if="deleteError"
                role="alert"
                class="error"
              >
                {{ deleteError }}
              </p>
              <div class="actions">
                <button
                  class="danger"
                  :disabled="deleting"
                  @click="removeMaterial"
                >
                  {{ ACTION_LABELS.DELETE }}
                </button>
                <button
                  :disabled="deleting"
                  @click="confirming = false"
                >
                  {{ ACTION_LABELS.CANCEL }}
                </button>
              </div>
            </div>
            <MaterialPublications
              :key="selected.id"
              :material-id="selected.id"
            />
          </template>
          <div
            v-else
            class="empty-state"
          >
            <span
              class="empty-icon"
              aria-hidden="true"
            >
              ✎
            </span>
            <h2>Всё начинается с идеи</h2>
            <p>Сохраните первый текст и начните вести историю публикаций.</p>
            <button
              class="primary"
              @click="editor = 'new'"
            >
              Создать материал
            </button>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
