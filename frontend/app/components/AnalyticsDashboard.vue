<script setup lang="ts">
import { ChartNoAxesCombined, Clock3, RefreshCw, TrendingUp } from '@lucide/vue';
import { metricDefinitions, type MetricKey } from '~/constants/metrics';
import { PLATFORM_ACCENTS } from '~/constants/platforms';
import type { Material, Measurement, Publication } from '~/types/postle';
import { errorMessage, formatDate, publicationPlatformName } from '~/utils/postle';

type Period = '7d' | '30d' | '90d' | 'all';
type AnalyticsEntry = {
  material: Material;
  publication: Publication;
  measurements: Measurement[];
  failed: boolean;
};
type TrendPoint = {
  date: string;
  label: string;
  timestamp: number;
  value: number;
  coverage: number;
};
type PlotPoint = TrendPoint & { x: number; y: number };

const props = defineProps<{ materials: Material[] }>();
const emit = defineEmits<{ openMaterial: [id: number]; openMaterials: [] }>();
const periods: { key: Period; label: string; days?: number }[] = [
  { key: '7d', label: '7 дней', days: 7 },
  { key: '30d', label: '30 дней', days: 30 },
  { key: '90d', label: '90 дней', days: 90 },
  { key: 'all', label: 'Всё время' },
];
const metricColors: Record<MetricKey, string> = {
  views: '#84d9cf',
  likes: '#efa28e',
  comments: '#93c9f4',
  reposts: '#bec4ff',
};
const entries = ref<AnalyticsEntry[]>([]);
const loading = ref(false);
const loadError = ref('');
const selectedPeriod = ref<Period>('30d');
const selectedMetric = ref<MetricKey>('views');
const updatedAt = ref<string | null>(null);
let requestVersion = 0;

const selectedMetricDefinition = computed(
  () =>
    metricDefinitions.find((metric) => metric.key === selectedMetric.value) ?? metricDefinitions[0],
);
const metricColor = computed(() => metricColors[selectedMetric.value]);
const failedHistories = computed(() => entries.value.filter((entry) => entry.failed).length);
const measuredPublications = computed(
  () => entries.value.filter((entry) => entry.measurements.length > 0).length,
);
const measurementBounds = computed(() => {
  let first = Number.POSITIVE_INFINITY;
  let last = 0;
  for (const entry of entries.value) {
    for (const measurement of entry.measurements) {
      const timestamp = Date.parse(measurement.measuredAt);
      if (timestamp < first) first = timestamp;
      if (timestamp > last) last = timestamp;
    }
  }
  return { first, last };
});

function measurementHasMetric(measurement: Measurement, key: MetricKey) {
  return !measurement.availableMetrics?.length || measurement.availableMetrics.includes(key);
}

function latestForMetric(entry: AnalyticsEntry, key: MetricKey) {
  return [...entry.measurements]
    .reverse()
    .find((measurement) => measurementHasMetric(measurement, key));
}

function metricTotal(key: MetricKey) {
  return entries.value.reduce((sum, entry) => {
    const measurement = latestForMetric(entry, key);
    return sum + (measurement?.[key] ?? 0);
  }, 0);
}

function metricCoverage(key: MetricKey) {
  return entries.value.filter((entry) => latestForMetric(entry, key)).length;
}

const metricStats = computed(() =>
  metricDefinitions.map((metric) => ({
    ...metric,
    value: metricTotal(metric.key),
    coverage: metricCoverage(metric.key),
  })),
);

const engagementParts = computed(() => {
  const keys: MetricKey[] = ['likes', 'comments', 'reposts'];
  return keys.map((key) => ({
    key,
    label: metricDefinitions.find((metric) => metric.key === key)?.label ?? key,
    value: metricTotal(key),
    color: metricColors[key],
    coverage: metricCoverage(key),
  }));
});
const engagementTotal = computed(() =>
  engagementParts.value.reduce((sum, item) => sum + item.value, 0),
);
const engagementRate = computed(() => {
  const views = metricTotal('views');
  return views ? (engagementTotal.value / views) * 100 : 0;
});
const engagementBackground = computed(() => {
  if (!engagementTotal.value) return 'conic-gradient(#4a4b52 0 100%)';
  let start = 0;
  const stops = engagementParts.value
    .filter((part) => part.value > 0)
    .map((part) => {
      const end = start + (part.value / engagementTotal.value) * 100;
      const stop = `${part.color} ${start}% ${end}%`;
      start = end;
      return stop;
    });
  return `conic-gradient(${stops.join(', ')})`;
});

function formatNumber(value: number) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(value);
}

function formatCompact(value: number) {
  return new Intl.NumberFormat('ru-RU', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

function formatDay(timestamp: number) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(timestamp);
}

function addUtcDays(date: Date, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function startOfUtcDay(timestamp: number) {
  const date = new Date(timestamp);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function snapshotValue(entry: AnalyticsEntry, metric: MetricKey, cutoff: number) {
  let selected: Measurement | undefined;
  for (const measurement of entry.measurements) {
    if (Date.parse(measurement.measuredAt) > cutoff) break;
    if (measurementHasMetric(measurement, metric)) selected = measurement;
  }
  return selected?.[metric];
}

const trendPoints = computed<TrendPoint[]>(() => {
  if (!measurementBounds.value.last) return [];

  const end = startOfUtcDay(measurementBounds.value.last);
  const range = periods.find((item) => item.key === selectedPeriod.value);
  const start = range?.days
    ? addUtcDays(end, 1 - range.days)
    : startOfUtcDay(measurementBounds.value.first);
  const dayCount = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1);
  const stride = selectedPeriod.value === 'all' ? Math.max(1, Math.ceil(dayCount / 90)) : 1;
  const dates: Date[] = [];
  for (let index = 0; index < dayCount; index += stride) dates.push(addUtcDays(start, index));
  if (dateKey(dates.at(-1)!) !== dateKey(end)) dates.push(end);

  return dates.map((date) => {
    const cutoff = date.getTime() + 86_399_999;
    let value = 0;
    let coverage = 0;
    for (const entry of entries.value) {
      const metricValue = snapshotValue(entry, selectedMetric.value, cutoff);
      if (metricValue !== undefined) {
        value += metricValue;
        coverage++;
      }
    }
    return {
      date: dateKey(date),
      label: formatDay(date.getTime()),
      timestamp: date.getTime(),
      value,
      coverage,
    };
  });
});

const chartWidth = 760;
const chartHeight = 270;
const chartPadding = { left: 58, right: 18, top: 16, bottom: 40 };
const chartModel = computed(() => {
  const source = trendPoints.value;
  if (!source.length) return { points: [] as PlotPoint[], yTicks: [], xTicks: [], areaPath: '' };

  const plotWidth = chartWidth - chartPadding.left - chartPadding.right;
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const maxValue = Math.max(1, ...source.map((point) => point.value));
  const axisMax = Math.max(4, Math.ceil(maxValue / 4) * 4);
  const points = source.map((point, index): PlotPoint => ({
    ...point,
    x:
      chartPadding.left +
      (source.length === 1 ? plotWidth / 2 : (index / (source.length - 1)) * plotWidth),
    y: chartPadding.top + (1 - point.value / axisMax) * plotHeight,
  }));
  const baseY = chartPadding.top + plotHeight;
  const areaPath = [
    `M ${points[0]!.x} ${baseY}`,
    ...points.map((point) => `L ${point.x} ${point.y}`),
    `L ${points.at(-1)!.x} ${baseY} Z`,
  ].join(' ');
  const yTicks = Array.from({ length: 5 }, (_, index) => {
    const value = (axisMax * (4 - index)) / 4;
    return { value, y: chartPadding.top + (index / 4) * plotHeight };
  });
  const tickCount = Math.min(5, points.length);
  const xTicks = Array.from({ length: tickCount }, (_, index) => {
    const pointIndex =
      tickCount === 1 ? 0 : Math.round((index * (points.length - 1)) / (tickCount - 1));
    const point = points[pointIndex]!;
    return { x: point.x, label: point.label, date: point.date, value: point.value };
  });

  return { points, yTicks, xTicks, areaPath };
});

const trendTitleId = useId();
const trendDescriptionId = useId();
const platformStats = computed(() => {
  const totals = new Map<string, { name: string; value: number; coverage: number }>();
  for (const entry of entries.value) {
    const measurement = latestForMetric(entry, selectedMetric.value);
    if (!measurement) continue;
    const name = publicationPlatformName(entry.publication);
    const key = name.toLocaleLowerCase();
    const current = totals.get(key) ?? { name, value: 0, coverage: 0 };
    current.value += measurement[selectedMetric.value];
    current.coverage++;
    totals.set(key, current);
  }
  return [...totals.values()].sort((a, b) => b.value - a.value);
});
const largestPlatformValue = computed(() =>
  Math.max(1, ...platformStats.value.map((item) => item.value)),
);

const topPosts = computed(() =>
  entries.value
    .flatMap((entry) => {
      const measurement = latestForMetric(entry, selectedMetric.value);
      if (!measurement) return [];
      const title = (entry.publication.finalText ?? entry.material.text).split('\n')[0]?.trim();
      return [
        {
          id: entry.publication.id,
          materialId: entry.material.id,
          platform: publicationPlatformName(entry.publication),
          title: title || 'Без названия',
          value: measurement[selectedMetric.value],
          publishedAt: entry.publication.publishedAt,
        },
      ];
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 5),
);

async function fetchAllPublications(materialId: number) {
  const publications: Publication[] = [];
  let page = 1;
  while (true) {
    const batch = await $fetch<Publication[]>(
      `/api/backend/materials/${materialId}/publications?page=${page}&limit=50`,
    );
    publications.push(...batch);
    if (batch.length < 50) return publications;
    page++;
  }
}

async function load() {
  const version = ++requestVersion;
  loading.value = true;
  loadError.value = '';
  try {
    const groups = await Promise.all(
      props.materials.map(async (material) => ({
        material,
        publications: await fetchAllPublications(material.id),
      })),
    );
    const targets = groups.flatMap(({ material, publications }) =>
      publications.map((publication) => ({ material, publication })),
    );
    const loaded: AnalyticsEntry[] = [];
    for (let offset = 0; offset < targets.length; offset += 8) {
      const batch = await Promise.all(
        targets.slice(offset, offset + 8).map(async ({ material, publication }) => {
          try {
            const measurements = await $fetch<Measurement[]>(
              `/api/backend/publications/${publication.id}/measurements`,
            );
            return {
              material,
              publication,
              measurements: [...measurements].sort(
                (a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt),
              ),
              failed: false,
            };
          } catch {
            return { material, publication, measurements: [], failed: true };
          }
        }),
      );
      loaded.push(...batch);
    }
    if (version === requestVersion) {
      entries.value = loaded;
      updatedAt.value = new Date().toISOString();
    }
  } catch (cause) {
    if (version === requestVersion) loadError.value = errorMessage(cause);
  } finally {
    if (version === requestVersion) loading.value = false;
  }
}

watch(
  () => props.materials.map((material) => material.id).join(','),
  () => void load(),
  {
    immediate: true,
  },
);
onScopeDispose(() => requestVersion++);
</script>

<template>
  <section
    class="analytics-dashboard"
    :aria-busy="loading"
  >
    <header class="analytics-header">
      <div>
        <span class="eyebrow">POSTLE / АНАЛИТИКА</span>
        <h1>
          Статистика
          <span
            class="pixel-cursor"
            aria-hidden="true"
          >
            _
          </span>
        </h1>
        <p class="muted">Что происходит с публикациями на всех площадках.</p>
      </div>
      <div class="analytics-header-actions">
        <span
          v-if="updatedAt"
          class="analytics-updated"
        >
          <Clock3 />
          Обновлено {{ formatDate(updatedAt) }}
        </span>
        <button
          :disabled="loading"
          @click="load"
        >
          <RefreshCw />
          {{ loading ? 'Обновляем…' : 'Обновить' }}
        </button>
      </div>
    </header>

    <div
      v-if="loadError"
      class="error banner"
      role="alert"
    >
      Не удалось загрузить аналитику: {{ loadError }}
      <button @click="load">Повторить</button>
    </div>
    <p
      v-else-if="loading && !entries.length"
      class="analytics-loading"
      role="status"
    >
      Собираем публикации и историю замеров…
    </p>
    <div
      v-else-if="!entries.length"
      class="analytics-empty-state"
    >
      <ChartNoAxesCombined aria-hidden="true" />
      <h2>Пока нечего анализировать</h2>
      <p>Добавь публикацию в материалах. Здесь появятся динамика и сравнение площадок.</p>
      <button
        class="primary"
        @click="emit('openMaterials')"
      >
        Открыть материалы
      </button>
    </div>
    <template v-else>
      <p
        v-if="failedHistories"
        class="analytics-warning"
        role="status"
      >
        Не загрузилась история {{ failedHistories }} публикаций. Итоги включают доступные замеры.
      </p>

      <div
        class="analytics-stat-grid"
        aria-label="Сумма последних доступных замеров"
      >
        <article class="analytics-stat-card analytics-publication-stat">
          <span>ПУБЛИКАЦИИ</span>
          <strong>{{ formatNumber(entries.length) }}</strong>
          <small>с замерами: {{ measuredPublications }}</small>
        </article>
        <article
          v-for="(metric, index) in metricStats"
          :key="metric.key"
          class="analytics-stat-card"
          :style="{ '--stat-accent': metricColors[metric.key] }"
        >
          <span>{{ metric.label.toLocaleUpperCase('ru-RU') }}</span>
          <strong>{{ formatNumber(metric.value) }}</strong>
          <small>данные: {{ metric.coverage }} / {{ entries.length }} постов</small>
          <span class="stat-index">{{ String(index + 1).padStart(2, '0') }}</span>
        </article>
      </div>

      <div class="analytics-controls">
        <div
          class="analytics-control-group"
          role="group"
          aria-label="Период графика"
        >
          <span class="eyebrow">ПЕРИОД</span>
          <button
            v-for="item in periods"
            :key="item.key"
            :class="{ active: selectedPeriod === item.key }"
            :aria-pressed="selectedPeriod === item.key"
            @click="selectedPeriod = item.key"
          >
            {{ item.label }}
          </button>
        </div>
        <div
          class="analytics-control-group"
          role="group"
          aria-label="Показатель графиков"
        >
          <span class="eyebrow">ПОКАЗАТЕЛЬ</span>
          <button
            v-for="metric in metricDefinitions"
            :key="metric.key"
            :class="{ active: selectedMetric === metric.key }"
            :aria-pressed="selectedMetric === metric.key"
            :style="{ '--metric-accent': metricColors[metric.key] }"
            @click="selectedMetric = metric.key"
          >
            {{ metric.label }}
          </button>
        </div>
      </div>

      <div class="analytics-grid analytics-main-grid">
        <article class="analytics-panel analytics-trend-panel">
          <header class="analytics-panel-heading">
            <div>
              <span class="eyebrow">ДИНАМИКА</span>
              <h2>{{ selectedMetricDefinition.label }} по дням</h2>
              <p class="muted small">Сумма последних доступных замеров на каждый день</p>
            </div>
            <span class="analytics-period-tag">{{ trendPoints.length }} точек</span>
          </header>
          <div
            v-if="trendPoints.length"
            class="analytics-chart-wrap"
          >
            <svg
              class="analytics-line-chart"
              :viewBox="`0 0 ${chartWidth} ${chartHeight}`"
              preserveAspectRatio="none"
              role="img"
              :aria-labelledby="trendTitleId"
              :aria-describedby="trendDescriptionId"
            >
              <title :id="trendTitleId">{{ selectedMetricDefinition.label }} по дням</title>
              <desc :id="trendDescriptionId">
                Динамика за {{ periods.find((item) => item.key === selectedPeriod)?.label }}. На
                последнюю дату: {{ formatNumber(trendPoints.at(-1)?.value ?? 0) }}.
              </desc>
              <g
                v-for="tick in chartModel.yTicks"
                :key="tick.value"
              >
                <line
                  :x1="chartPadding.left"
                  :x2="chartWidth - chartPadding.right"
                  :y1="tick.y"
                  :y2="tick.y"
                  class="chart-gridline"
                />
                <text
                  :x="chartPadding.left - 10"
                  :y="tick.y + 4"
                  text-anchor="end"
                  class="chart-axis-label"
                >
                  {{ formatCompact(tick.value) }}
                </text>
              </g>
              <path
                :d="chartModel.areaPath"
                :fill="metricColor"
                class="chart-area"
              />
              <polyline
                :points="chartModel.points.map((point) => `${point.x},${point.y}`).join(' ')"
                :stroke="metricColor"
                class="chart-line"
              />
              <circle
                v-for="point in chartModel.points"
                :key="point.date"
                :cx="point.x"
                :cy="point.y"
                r="3"
                :fill="metricColor"
                class="chart-point"
              >
                <title>{{ point.label }}: {{ formatNumber(point.value) }}</title>
              </circle>
              <text
                v-for="tick in chartModel.xTicks"
                :key="tick.date"
                :x="tick.x"
                :y="chartHeight - 8"
                text-anchor="middle"
                class="chart-axis-label"
              >
                {{ tick.label }}
              </text>
            </svg>
          </div>
          <div
            v-else
            class="analytics-chart-empty"
          >
            <TrendingUp aria-hidden="true" />
            <span>За этот период замеров нет. Переключи период или добавь новый замер.</span>
          </div>
          <footer class="analytics-panel-footer">
            <span>
              Последний замер:
              {{
                measurementBounds.last
                  ? formatDate(new Date(measurementBounds.last).toISOString())
                  : '—'
              }}
            </span>
            <span>
              Вся история:
              {{
                trendPoints.length ? `${trendPoints[0]!.label} — ${trendPoints.at(-1)!.label}` : '—'
              }}
            </span>
          </footer>
        </article>

        <article class="analytics-panel engagement-panel">
          <header class="analytics-panel-heading">
            <div>
              <span class="eyebrow">ВОВЛЕЧЁННОСТЬ</span>
              <h2>Из чего состоят реакции</h2>
            </div>
          </header>
          <div class="engagement-content">
            <div
              class="engagement-donut"
              :style="{ background: engagementBackground }"
              aria-hidden="true"
            >
              <div>
                <strong>{{ formatCompact(engagementTotal) }}</strong>
                <span>реакций</span>
              </div>
            </div>
            <div class="engagement-legend">
              <div
                v-for="part in engagementParts"
                :key="part.key"
              >
                <span class="legend-label">
                  <i :style="{ background: part.color }"></i>
                  {{ part.label }}
                </span>
                <strong>{{ formatCompact(part.value) }}</strong>
                <small>
                  {{ engagementTotal ? Math.round((part.value / engagementTotal) * 100) : 0 }}%
                </small>
              </div>
            </div>
          </div>
          <div class="engagement-rate">
            <span>ER по последним замерам</span>
            <strong>
              {{ engagementRate.toLocaleString('ru-RU', { maximumFractionDigits: 1 }) }}%
            </strong>
          </div>
          <p class="muted small">Реакции / просмотры. Сводное значение по всем публикациям.</p>
        </article>
      </div>

      <div class="analytics-grid analytics-secondary-grid">
        <article class="analytics-panel">
          <header class="analytics-panel-heading">
            <div>
              <span class="eyebrow">ПО ПЛОЩАДКАМ</span>
              <h2>{{ selectedMetricDefinition.label }}</h2>
            </div>
            <span class="analytics-period-tag">{{ platformStats.length }} площадок</span>
          </header>
          <div
            v-if="platformStats.length"
            class="platform-chart-list"
          >
            <div
              v-for="(platform, index) in platformStats"
              :key="platform.name"
              class="platform-chart-row"
            >
              <div class="platform-chart-label">
                <span>{{ platform.name }}</span>
                <strong>{{ formatNumber(platform.value) }}</strong>
              </div>
              <div class="platform-chart-track">
                <span
                  :style="{
                    width: `${(platform.value / largestPlatformValue) * 100}%`,
                    background: PLATFORM_ACCENTS[index % PLATFORM_ACCENTS.length],
                  }"
                ></span>
              </div>
              <small>{{ platform.coverage }} публикаций с данными</small>
            </div>
          </div>
          <div
            v-else
            class="analytics-chart-empty"
          >
            Пока нет замеров для сравнения.
          </div>
        </article>

        <article class="analytics-panel top-posts-panel">
          <header class="analytics-panel-heading">
            <div>
              <span class="eyebrow">ТОП ПУБЛИКАЦИЙ</span>
              <h2>По показателю «{{ selectedMetricDefinition.label.toLowerCase() }}»</h2>
            </div>
            <span class="analytics-period-tag">ТОП {{ topPosts.length }}</span>
          </header>
          <ol
            v-if="topPosts.length"
            class="top-post-list"
          >
            <li
              v-for="(post, index) in topPosts"
              :key="post.id"
            >
              <span class="top-post-rank">{{ String(index + 1).padStart(2, '0') }}</span>
              <div class="top-post-info">
                <button
                  class="top-post-title"
                  @click="emit('openMaterial', post.materialId)"
                >
                  {{ post.title }}
                </button>
                <span>{{ post.platform }} · {{ formatDay(Date.parse(post.publishedAt)) }}</span>
              </div>
              <strong>{{ formatNumber(post.value) }}</strong>
            </li>
          </ol>
          <div
            v-else
            class="analytics-chart-empty"
          >
            Сначала добавь замер к публикации.
          </div>
        </article>
      </div>
    </template>
  </section>
</template>
