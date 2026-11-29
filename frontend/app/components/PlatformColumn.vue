<script setup lang="ts">
import type { MetricKey } from '~/constants/metrics';
import type { BoardEntry } from '~/types/postle';
import { metricDefinitions as metrics } from '~/constants/metrics';
import { BOARD_MESSAGES } from '~/constants/texts';
defineProps<{ column: { name: string; entries: BoardEntry[] }; accent: string; query: string }>();
const emit = defineEmits<{
  action: [entry: BoardEntry, mode: 'measurement' | 'history' | 'edit'];
  open: [id: number];
}>();
function sum(items: BoardEntry[], key: MetricKey) {
  return items
    .reduce((total, item) => total + (item.latest?.[key] ?? 0), 0)
    .toLocaleString('ru-RU');
}
</script>
<template>
  <section
    class="platform-column"
    :aria-label="`Публикации ${column.name}`"
    :style="{ '--platform': accent }"
  >
    <div class="column-summary">
      <header class="platform-heading">
        <span
          class="platform-symbol"
          aria-hidden="true"
        >
          {{ column.name.slice(0, 2).toUpperCase() }}
        </span>
        <h2>{{ column.name }}</h2>
        <span class="platform-count">{{ column.entries.length }}</span>
      </header>
      <div
        class="platform-total"
        aria-label="Сумма последних показателей постов площадки"
      >
        <span
          v-if="query"
          class="filtered-totals"
        >
          {{ BOARD_MESSAGES.FILTERED_TOTALS }}
        </span>
        <dl>
          <div
            v-for="metric in metrics"
            :key="metric.key"
          >
            <dt>{{ metric.label }}</dt>
            <dd>
              {{
                column.entries.some((entry) => entry.failed) ? '—' : sum(column.entries, metric.key)
              }}
            </dd>
          </div>
        </dl>
      </div>
    </div>
    <div
      class="platform-posts"
      tabindex="0"
      role="region"
      :aria-label="`Список публикаций ${column.name}`"
    >
      <BoardPost
        v-for="entry in column.entries"
        :key="entry.publication.id"
        :entry="entry"
        @action="(mode) => emit('action', entry, mode)"
        @open-material="emit('open', entry.material.id)"
      />
      <p
        v-if="!column.entries.length"
        class="muted"
      >
        Нет совпадений
      </p>
    </div>
  </section>
</template>

<style scoped>
.platform-column {
  height: max(52rem, 92dvh);
  max-height: none;
  overflow: hidden;
  container-type: inline-size;
}
.column-summary {
  flex-shrink: 0;
  background: #26272c;
  border-bottom: 0.0625rem solid #41434c;
}
.platform-posts {
  padding: 0.75rem;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-color: #73757e #27282d;
}
.platform-posts:focus-visible {
  outline: 0.125rem solid var(--accent);
  outline-offset: -0.125rem;
}
.platform-heading {
  padding: 0.625rem 1rem;
  background: transparent;
  border-bottom: 0;
}
.platform-count {
  border-color: transparent;
  color: #b7bac4;
}
.platform-total {
  margin: 0;
  border: 0;
  background: transparent;
  padding: 0.25rem 1rem 0.75rem;
}
.platform-total dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.375rem 1rem;
  margin: 0;
}
.filtered-totals {
  display: block;
  margin-bottom: 0.375rem;
  font:
    0.875rem/1.5 system-ui,
    sans-serif;
  color: #adb0bd;
}
.platform-total dt {
  font:
    0.875rem/1.5 system-ui,
    sans-serif;
  color: #adb0bd;
}
.platform-total dd {
  font-size: 0.9375rem;
  font-weight: 400;
  color: #c1c4ce;
  color: color-mix(in srgb, var(--platform) 65%, #c1c4ce);
}
</style>
