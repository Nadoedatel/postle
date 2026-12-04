<script setup lang="ts">
import { ACTION_LABELS } from '~/constants/texts';
import {
  TEXT_MAX_LENGTH,
  PLATFORM_NAME_MAX_LENGTH,
  COUNTER_MAX_VALUE,
  EDITOR_LABELS,
} from '~/constants/editor';
import type { EditorKind, Material, Publication, Measurement } from '~/types/postle';
const props = defineProps<{
  kind: EditorKind;
  endpoint: string;
  record?: Material | Publication | Measurement;
}>();
const emit = defineEmits<{ saved: []; cancel: [] }>();
const {
  busy,
  error,
  form,
  counters,
  platforms,
  platformsLoading,
  platformName,
  addingPlatform,
  isPlatformFormOpen,
  selectedPlatformId,
  createPlatform,
  submit,
} = useRecordEditor(props, () => emit('saved'));
</script>

<template>
  <form
    :aria-label="EDITOR_LABELS[kind]"
    class="editor"
    @submit.prevent="submit"
  >
    <fieldset :disabled="busy">
      <legend>{{ record ? 'Редактирование' : 'Новая запись' }}</legend>
      <label v-if="kind === 'material'">
        Текст материала
        <textarea
          v-model="form.text"
          name="text"
          required
          :maxlength="TEXT_MAX_LENGTH"
          rows="6"
          autofocus
        />
      </label>
      <template v-if="kind === 'publication'">
        <label for="publication-platform">
          {{ ACTION_LABELS.PLATFORM_NAME }}
          <select
            id="publication-platform"
            v-model="selectedPlatformId"
            name="platformId"
            required
            :disabled="platformsLoading"
          >
            <option
              value=""
              disabled
            >
              {{
                platformsLoading ? ACTION_LABELS.LOADING_PLATFORMS : ACTION_LABELS.SELECT_PLATFORM
              }}
            </option>
            <option
              v-for="platform in platforms"
              :key="platform.id"
              :value="platform.id"
            >
              {{ platform.name }}
            </option>
          </select>
        </label>
        <button
          type="button"
          :disabled="platformsLoading"
          @click="
            isPlatformFormOpen = !isPlatformFormOpen;
            error = '';
          "
        >
          {{ isPlatformFormOpen ? ACTION_LABELS.CANCEL : ACTION_LABELS.ADD_PLATFORM }}
        </button>
        <div
          v-if="isPlatformFormOpen"
          class="platform-creator"
        >
          <label for="new-platform-name">
            {{ ACTION_LABELS.PLATFORM_NAME }}
            <input
              id="new-platform-name"
              v-model="platformName"
              name="newPlatformName"
              :maxlength="PLATFORM_NAME_MAX_LENGTH"
              autocomplete="off"
              @keydown.enter.prevent="createPlatform"
            />
          </label>
          <button
            type="button"
            :disabled="addingPlatform"
            @click="createPlatform"
          >
            {{ addingPlatform ? ACTION_LABELS.SAVING : ACTION_LABELS.SAVE_PLATFORM }}
          </button>
        </div>
        <label>
          Текст публикации
          <span class="muted">· необязательно</span>
          <textarea
            v-model="form.finalText"
            name="finalText"
            :maxlength="TEXT_MAX_LENGTH"
            rows="4"
          />
        </label>
      </template>
      <label v-if="kind !== 'material'">
        {{ kind === 'publication' ? 'Дата публикации' : 'Дата замера' }}
        <input
          v-model="form.date"
          name="date"
          type="datetime-local"
          required
        />
        <small>Ваше местное время</small>
      </label>
      <div
        v-if="kind === 'measurement'"
        class="counter-inputs"
      >
        <label
          v-for="counter in counters"
          :key="counter.key"
        >
          {{ counter.label }}
          <input
            v-model.number="form[counter.key]"
            :name="counter.key"
            type="number"
            required
            min="0"
            :max="COUNTER_MAX_VALUE"
            step="1"
          />
        </label>
      </div>
      <p
        v-if="error"
        role="alert"
        class="error"
      >
        {{ error }}
      </p>
      <div class="actions">
        <button
          class="primary"
          type="submit"
        >
          {{ busy ? ACTION_LABELS.SAVING : ACTION_LABELS.SAVE }}
        </button>
        <button
          type="button"
          @click="emit('cancel')"
        >
          {{ ACTION_LABELS.CANCEL }}
        </button>
      </div>
    </fieldset>
  </form>
</template>
