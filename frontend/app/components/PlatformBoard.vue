<script setup lang="ts">
import { ACTION_LABELS } from '~/constants/texts';
import { Plus, RefreshCw, X } from '@lucide/vue';
import { PLATFORM_ACCENTS } from '~/constants/platforms';
import { metricDefinitions } from '~/constants/metrics';
import type { Material, BoardEntry } from '~/types/postle';
import { publicationPlatformName } from '~/utils/postle';
const props = defineProps<{ materials: Material[] }>();
const emit = defineEmits<{ open: [materialId: number]; create: []; refresh: [] }>();
const { entries, loading, error, load } = usePlatformBoard(() => props.materials);
const query = ref('');
const dialog = useTemplateRef<HTMLDialogElement>('publicationDialog');
const focused = ref<BoardEntry | null>(null);
const action = ref<'measurement' | 'history' | 'edit'>('history');
function openPublication(entry: BoardEntry, mode: 'measurement' | 'history' | 'edit') {
  focused.value = entry;
  action.value = mode;
  dialog.value?.showModal();
}
function closePublication() {
  dialog.value?.close();
  focused.value = null;
}
async function publicationChanged() {
  closePublication();
  await load();
}
const metrics = metricDefinitions;
const columns = computed(() => {
  const groups = new Map<string, { name: string; entries: BoardEntry[] }>();
  for (const entry of entries.value) {
    const name = publicationPlatformName(entry.publication);
    const key = name.toLocaleLowerCase();
    if (!groups.has(key)) groups.set(key, { name, entries: [] });
    if (
      `${entry.material.text} ${entry.publication.finalText ?? ''} ${name}`
        .toLocaleLowerCase()
        .includes(query.value.toLocaleLowerCase())
    )
      groups.get(key)!.entries.push(entry);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
});
const totals = computed(() =>
  metrics.map((metric) => ({
    ...metric,
    value: entries.value.reduce((sum, entry) => sum + (entry.latest?.[metric.key] ?? 0), 0),
  })),
);
const incomplete = computed(() => entries.value.some((entry) => entry.failed));
</script>
<template>
  <section
    class="board-view"
    aria-label="Статистика по площадкам"
    :aria-busy="loading"
  >
    <dialog
      ref="publicationDialog"
      class="publication-dialog"
      aria-labelledby="publication-dialog-title"
      @close="focused = null"
      @click="
        (event) => {
          if (event.target === dialog) closePublication();
        }
      "
    >
      <template v-if="focused">
        <header class="dialog-header">
          <div>
            <span class="eyebrow">УПРАВЛЕНИЕ ПУБЛИКАЦИЕЙ</span>
            <h2 id="publication-dialog-title">
              {{ publicationPlatformName(focused.publication) }} / пост #{{
                focused.publication.id
              }}
            </h2>
          </div>
          <button
            :aria-label="ACTION_LABELS.CLOSE_PUBLICATION"
            @click="closePublication"
          >
            <X />
          </button>
        </header>
        <PublicationCard
          :key="`${focused.publication.id}-${action}`"
          :publication="focused.publication"
          :initial-action="action"
          @changed="publicationChanged"
          @measurements-changed="load"
        />
      </template>
    </dialog>
    <div class="board-toolbar">
      <div>
        <h1>
          Публикации
          <span
            class="pixel-cursor"
            aria-hidden="true"
          >
            _
          </span>
        </h1>
      </div>
      <button
        class="primary"
        @click="emit('create')"
      >
        <Plus />
        Материал
      </button>
    </div>
    <div
      v-if="loading"
      class="board-message"
      role="status"
    >
      Загрузка доски…
    </div>
    <div
      v-else-if="error"
      class="error banner"
      role="alert"
    >
      {{ error }}
      <button @click="emit('refresh')">{{ ACTION_LABELS.RETRY }}</button>
    </div>
    <template v-else>
      <div
        class="overview-stats"
        role="group"
        aria-label="Сумма последних показателей публикаций за всё время"
      >
        <div class="overview-cell">
          <span>ПУБЛИКАЦИИ</span>
          <strong>{{ entries.length }}</strong>
        </div>
        <div
          v-for="metric in totals"
          :key="metric.key"
          class="overview-cell"
        >
          <span>{{ metric.label }}</span>
          <strong>{{ incomplete ? '—' : metric.value.toLocaleString('ru-RU') }}</strong>
        </div>
      </div>
      <div
        v-if="incomplete"
        class="error banner"
        role="alert"
      >
        Часть статистики недоступна. Итоги колонок с ошибками скрыты.
        <button @click="load">{{ ACTION_LABELS.RETRY }}</button>
      </div>
      <div class="board-filter">
        <label>
          <span class="sr-only">Поиск по публикациям</span>
          <input
            v-model="query"
            name="board-search"
            type="search"
            placeholder="Найти публикацию…"
          />
        </label>
        <span class="eyebrow">{{ columns.length }} ПЛОЩАДОК / ПОСЛЕДНИЕ ЗАМЕРЫ</span>
        <button @click="emit('refresh')">
          <RefreshCw />
          {{ ACTION_LABELS.REFRESH }}
        </button>
      </div>
      <div
        v-if="columns.length"
        class="platform-board"
        tabindex="0"
        role="region"
        aria-label="Колонки площадок, прокрутка по горизонтали"
      >
        <PlatformColumn
          v-for="(column, index) in columns"
          :key="column.name"
          :column="column"
          :query="query"
          :accent="PLATFORM_ACCENTS[index % PLATFORM_ACCENTS.length]!"
          @action="openPublication"
          @open="emit('open', $event)"
        />
      </div>
      <div
        v-else
        class="empty-state"
      >
        <span
          class="empty-icon"
          aria-hidden="true"
        >
          [ + ]
        </span>
        <h2>Первый пост — начало истории</h2>
        <p>
          Создайте материал и добавьте публикацию.
          <br />
          Площадка появится на доске автоматически.
        </p>
        <button
          class="primary"
          @click="emit('create')"
        >
          Создать материал
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.board-toolbar {
  margin-bottom: 0.75rem;
}
.board-toolbar h1 {
  font-size: 1.25rem;
  margin: 0;
}
.overview-stats {
  margin-bottom: 0.75rem;
  box-shadow: none;
}
.overview-cell {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.625rem 0.875rem;
}
.overview-cell > span {
  font-size: 0.8125rem;
  letter-spacing: 0;
  text-transform: none;
}
.overview-cell strong {
  font-size: 1.375rem;
  margin: 0;
  white-space: nowrap;
}
.board-filter {
  gap: 1rem;
  margin-bottom: 0.75rem;
}
.board-filter .eyebrow {
  font-size: 0.8125rem;
  font-weight: 400;
}
@media (max-width: 62.5rem) {
  .overview-stats {
    display: flex;
    flex-wrap: wrap;
  }
  .overview-cell {
    flex: 1 1 10rem;
    border-bottom: 0;
  }
}
@media (max-width: 43.75rem) {
  .board-toolbar h1 {
    font-size: 1.125rem;
  }
  .overview-cell {
    flex-basis: 8rem;
  }
}
</style>
