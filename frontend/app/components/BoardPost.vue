<script setup lang="ts">
import type { MetricKey } from '~/constants/metrics';
import { ACTION_LABELS, BOARD_MESSAGES } from '~/constants/texts';
import { MILLISECONDS_PER_HOUR, HOURS_PER_DAY } from '~/constants/editor';
import { metricIcons as icons } from '~/constants/metricIcons';
import type { BoardEntry } from '~/types/postle';
import { formatDate } from '~/utils/postle';
import { metricDefinitions } from '~/constants/metrics';
import { CalendarDays, History, MoreHorizontal, Pencil, Plus, ArrowUpRight } from '@lucide/vue';

const props = defineProps<{ entry: BoardEntry }>();
const emit = defineEmits<{
  action: [mode: 'measurement' | 'history' | 'edit'];
  openMaterial: [];
}>();
const textExpanded = ref(false);
const textId = useId();
const text = computed(() => props.entry.publication.finalText ?? props.entry.material.text);
const title = computed(() => text.value.split('\n')[0]);
const excerpt = computed(() => text.value.split('\n').slice(1).join('\n').trim());
const measuredAgo = computed(() => {
  if (props.entry.failed) return BOARD_MESSAGES.STATISTICS_ERROR;
  if (!props.entry.latest) return BOARD_MESSAGES.NO_STATISTICS;
  const hours = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(props.entry.latest.measuredAt)) / MILLISECONDS_PER_HOUR),
  );
  if (hours < 1) return BOARD_MESSAGES.RECENT_MEASUREMENT;
  if (hours < HOURS_PER_DAY) return `Замер ${hours} ч назад`;
  return `Замер ${Math.floor(hours / HOURS_PER_DAY)} дн. назад`;
});
function delta(key: MetricKey) {
  if (!props.entry.latest || !props.entry.previous) return null;
  const value = props.entry.latest[key] - props.entry.previous[key];
  return `${value > 0 ? '+' : ''}${value.toLocaleString('ru-RU')}`;
}
</script>
<template>
  <article class="BoardPost">
    <header class="post-header">
      <span class="post-status">{{ measuredAgo }}</span>
      <details class="post-menu">
        <summary :aria-label="ACTION_LABELS.PUBLICATION_ACTIONS"><MoreHorizontal /></summary>
        <div class="post-menu-panel">
          <button @click="emit('action', 'edit')">
            <Pencil />
            {{ ACTION_LABELS.EDIT_DELETE }}
          </button>
          <button @click="emit('openMaterial')">
            <ArrowUpRight />
            {{ ACTION_LABELS.SOURCE_MATERIAL }}
          </button>
        </div>
      </details>
    </header>
    <button
      class="post-title-button"
      :aria-expanded="textExpanded"
      :aria-controls="excerpt ? textId : undefined"
      :class="{ _expanded: textExpanded }"
      @click="textExpanded = !textExpanded"
    >
      {{ title }}
    </button>
    <p
      v-if="excerpt"
      :id="textId"
      class="post-excerpt"
      :class="{ _expanded: textExpanded }"
    >
      {{ excerpt }}
    </p>
    <button
      class="text-toggle"
      :aria-expanded="textExpanded"
      :aria-controls="excerpt ? textId : undefined"
      @click="textExpanded = !textExpanded"
    >
      {{ textExpanded ? ACTION_LABELS.COLLAPSE_TEXT : ACTION_LABELS.EXPAND_TEXT }}
    </button>
    <p class="post-date">
      <CalendarDays />
      <time :datetime="entry.publication.publishedAt">
        {{ formatDate(entry.publication.publishedAt) }}
      </time>
    </p>
    <dl
      v-if="entry.latest"
      class="card-metrics"
    >
      <div
        v-for="metric in metricDefinitions"
        :key="metric.key"
      >
        <dt>
          <component :is="icons[metric.key]" />
          {{ metric.label }}
        </dt>
        <dd>
          {{ entry.latest[metric.key].toLocaleString('ru-RU') }}
          <small
            v-if="delta(metric.key) !== null"
            :title="BOARD_MESSAGES.DELTA_TITLE"
          >
            {{ delta(metric.key) }}
          </small>
        </dd>
      </div>
    </dl>
    <p
      v-else
      class="no-measurements"
    >
      {{ entry.failed ? BOARD_MESSAGES.RETRY_STATISTICS : BOARD_MESSAGES.FIRST_MEASUREMENT }}
    </p>
    <footer class="post-actions">
      <button
        class="primary"
        @click="emit('action', 'measurement')"
      >
        <Plus />
        {{ ACTION_LABELS.RECORD_STATISTICS }}
      </button>
      <button @click="emit('action', 'history')">
        <History />
        {{ ACTION_LABELS.HISTORY }}
      </button>
    </footer>
    <p
      v-if="entry.previous"
      class="delta-caption"
    >
      {{ BOARD_MESSAGES.DELTA_CAPTION }}
    </p>
  </article>
</template>
<style scoped src="~/assets/board-post.css" />
