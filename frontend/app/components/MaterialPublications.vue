<script setup lang="ts">
import { ACTION_LABELS } from '~/constants/texts';
import type { Publication } from '~/types/postle';
import { errorMessage } from '~/utils/postle';
const props = defineProps<{ materialId: number }>();
const endpoint = computed(() => `/api/backend/materials/${props.materialId}/publications`);
const {
  data: publications,
  status,
  error: fetchError,
  refresh,
} = await useFetch<Publication[]>(endpoint, { default: () => [] });
const error = computed(() => (fetchError.value ? errorMessage(fetchError.value) : ''));
const loading = computed(() => status.value === 'pending');
const publicationEditor = ref(false);
async function publicationSaved() {
  publicationEditor.value = false;
  await refresh();
}
</script>
<template>
  <section
    class="MaterialPublications"
    aria-label="Публикации материала"
    :aria-busy="loading"
  >
    <div class="publications-heading">
      <div>
        <h2>
          Публикации
          <span class="muted">{{ publications.length }}</span>
        </h2>
        <p class="muted small">Где вышел материал и как его приняли</p>
      </div>
      <button @click="publicationEditor = !publicationEditor">+ Публикация</button>
    </div>
    <RecordEditor
      v-if="publicationEditor"
      kind="publication"
      :endpoint="`/api/backend/materials/${materialId}/publications`"
      @saved="publicationSaved"
      @cancel="publicationEditor = false"
    />
    <p
      v-if="loading"
      role="status"
    >
      Загружаем публикации…
    </p>
    <div
      v-else-if="error"
      role="alert"
      class="error"
    >
      {{ error }}
      <button @click="refresh()">{{ ACTION_LABELS.RETRY }}</button>
    </div>
    <template v-else>
      <PublicationCard
        v-for="publication in publications"
        :key="publication.id"
        :publication="publication"
        @changed="refresh"
      />
      <div
        v-if="!publications.length && !publicationEditor"
        class="empty-state"
      >
        <span
          class="empty-icon"
          aria-hidden="true"
        >
          ↗
        </span>
        <h3>Материал готов к выходу</h3>
        <p>
          Добавьте площадку и дату публикации.
          <br />
          Затем запишите первые результаты.
        </p>
        <button @click="publicationEditor = true">Добавить публикацию</button>
      </div>
    </template>
  </section>
</template>
