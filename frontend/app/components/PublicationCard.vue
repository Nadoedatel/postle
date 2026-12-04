<script setup lang="ts">
import { ACTION_LABELS } from '~/constants/texts';
import { Plus, History, Pencil, Trash2 } from '@lucide/vue';
import { metricIcons } from '~/constants/metricIcons';
import { metricDefinitions } from '~/constants/metrics';
import { errorMessage, formatDate, publicationPlatformName } from '~/utils/postle';
import type { Publication, Measurement } from '~/types/postle';
const props = defineProps<{
  publication: Publication;
  initialAction?: 'measurement' | 'history' | 'edit';
}>();
const emit = defineEmits<{ changed: []; measurementsChanged: [] }>();
const endpoint = computed(() => `/api/backend/publications/${props.publication.id}/measurements`);
const {
  data: measurements,
  status,
  error: loadError,
  refresh,
} = await useFetch<Measurement[]>(endpoint, { default: () => [] });
const editing = ref(props.initialAction === 'edit');
const editor = ref<Measurement | 'new' | null>(
  props.initialAction === 'measurement' ? 'new' : null,
);
const confirming = ref<number | 'publication' | null>(null);
const busy = ref(false);
const error = ref('');
const expanded = ref(props.initialAction === 'history');
const deleteTrigger = ref<HTMLElement | null>(null);
const cancelDeleteButton = useTemplateRef<HTMLButtonElement>('cancelDelete');
const historyToggle = useTemplateRef<HTMLButtonElement>('historyToggle');
const confirmationTitleId = useId();
const confirmationDescriptionId = useId();
const latest = computed(() => measurements.value.at(-1));
const publicationEndpoint = computed(
  () =>
    `/api/backend/materials/${props.publication.materialId}/publications/${props.publication.id}`,
);
async function remove() {
  if (busy.value || confirming.value === null) return;
  busy.value = true;
  error.value = '';
  const target = confirming.value;
  try {
    await $fetch(
      target === 'publication' ? publicationEndpoint.value : `${endpoint.value}/${target}`,
      { method: 'DELETE' },
    );
    confirming.value = null;
    if (target === 'publication') emit('changed');
    else {
      await refresh();
      emit('measurementsChanged');
    }
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    busy.value = false;
  }
}
async function savedMeasurement() {
  editor.value = null;
  await refresh();
  emit('measurementsChanged');
}
function requestDelete(target: number | 'publication') {
  deleteTrigger.value =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  confirming.value = target;
  error.value = '';
}
watch(confirming, async (target) => {
  await nextTick();
  if (target !== null) cancelDeleteButton.value?.focus();
  else if (deleteTrigger.value?.isConnected) deleteTrigger.value.focus();
  else if (historyToggle.value?.isConnected) historyToggle.value.focus();
});
</script>
<template>
  <article class="publication-card">
    <header class="card-heading">
      <div>
        <span class="eyebrow">ПУБЛИКАЦИЯ #{{ publication.id }}</span>
        <h3>{{ publicationPlatformName(publication) }}</h3>
        <p class="muted">{{ formatDate(publication.publishedAt) }}</p>
      </div>
      <div class="actions">
        <button @click="editing = !editing">
          <Pencil />
          {{ ACTION_LABELS.EDIT }}
        </button>
        <button
          class="danger-text"
          @click="requestDelete('publication')"
        >
          <Trash2 />
          {{ ACTION_LABELS.DELETE }}
        </button>
      </div>
    </header>
    <RecordEditor
      v-if="editing"
      kind="publication"
      :endpoint="publicationEndpoint"
      :record="publication"
      @cancel="editing = false"
      @saved="
        editing = false;
        emit('changed');
      "
    />
    <p
      v-if="publication.finalText"
      class="post-text"
    >
      {{ publication.finalText }}
    </p>
    <div class="metrics">
      <div
        v-for="metric in metricDefinitions"
        :key="metric.key"
      >
        <strong>{{ latest ? latest[metric.key].toLocaleString('ru-RU') : '—' }}</strong>
        <span>
          <component :is="metricIcons[metric.key]" />
          {{ metric.label }}
        </span>
      </div>
    </div>
    <p
      v-if="latest"
      class="muted small"
    >
      Последний замер: {{ formatDate(latest.measuredAt) }}
    </p>
    <p
      v-else-if="status === 'pending'"
      role="status"
    >
      Загружаем статистику…
    </p>
    <p
      v-else-if="!loadError"
      class="muted small"
    >
      Добавьте первый замер, чтобы отслеживать результат.
    </p>
    <div
      v-if="loadError"
      role="alert"
      class="error"
    >
      Не удалось загрузить замеры.
      <button @click="refresh()">{{ ACTION_LABELS.RETRY }}</button>
    </div>
    <div class="actions section-actions">
      <button
        class="primary"
        @click="editor = 'new'"
      >
        <Plus />
        {{ ACTION_LABELS.ADD_MEASUREMENT }}
      </button>
      <button
        ref="historyToggle"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        <History />
        {{ expanded ? 'Скрыть историю' : `История замеров (${measurements.length})` }}
      </button>
    </div>
    <RecordEditor
      v-if="editor"
      :key="editor === 'new' ? 'new' : editor.id"
      kind="measurement"
      :endpoint="editor === 'new' ? endpoint : `${endpoint}/${editor.id}`"
      :record="editor === 'new' ? undefined : editor"
      @cancel="editor = null"
      @saved="savedMeasurement"
    />
    <p
      v-if="expanded && !measurements.length && !loadError && status !== 'pending'"
      class="history-empty"
    >
      История пока пуста. Нажмите «Добавить замер» и запишите первые показатели.
    </p>
    <MeasurementHistory
      v-if="expanded && measurements.length"
      :measurements="measurements"
      :platform="publicationPlatformName(publication)"
      @edit="editor = $event"
      @remove="requestDelete"
    />
    <div
      v-if="confirming !== null"
      class="confirmation"
      role="dialog"
      aria-modal="false"
      :aria-labelledby="confirmationTitleId"
      :aria-describedby="confirmationDescriptionId"
    >
      <p :id="confirmationTitleId">
        {{
          confirming === 'publication'
            ? 'Удалить публикацию? Сначала нужно удалить её замеры.'
            : 'Удалить этот замер? Действие нельзя отменить.'
        }}
      </p>
      <p :id="confirmationDescriptionId">Действие нельзя отменить.</p>
      <p
        v-if="error"
        role="alert"
        class="error"
      >
        {{ error }}
      </p>
      <div class="actions">
        <button
          class="danger"
          :disabled="busy"
          @click="remove"
        >
          {{ busy ? ACTION_LABELS.DELETING : ACTION_LABELS.DELETE }}
        </button>
        <button
          ref="cancelDelete"
          :disabled="busy"
          @click="confirming = null"
        >
          {{ ACTION_LABELS.CANCEL }}
        </button>
      </div>
    </div>
  </article>
</template>
