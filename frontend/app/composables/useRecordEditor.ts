import { MILLISECONDS_PER_MINUTE } from '~/constants/editor';
import { METRIC_KEYS, metricDefinitions } from '~/constants/metrics';
import { errorMessage } from '~/utils/postle';
import type { EditorKind, Material, Measurement, Platform, Publication } from '~/types/postle';

/** Manages form defaults, payload conversion and persistence for a single editor instance. */
export function useRecordEditor(
  props: { kind: EditorKind; endpoint: string; record?: Material | Publication | Measurement },
  onSaved: () => void,
) {
  const busy = ref(false);
  const error = ref('');
  const record = props.record;
  const material = record && 'text' in record ? record : undefined;
  const publication = record && 'platformId' in record ? record : undefined;
  const measurement = record && 'measuredAt' in record ? record : undefined;
  const platforms = ref<Platform[]>([]);
  const platformsLoading = ref(false);
  const platformName = ref('');
  const addingPlatform = ref(false);
  const isPlatformFormOpen = ref(false);
  function localDate(value?: string) {
    const date = value ? new Date(value) : new Date();
    return new Date(date.getTime() - date.getTimezoneOffset() * MILLISECONDS_PER_MINUTE)
      .toISOString()
      .slice(0, 16);
  }
  const form = reactive({
    text: material?.text ?? '',
    platformId: publication?.platformId ?? (null as number | null),
    date: localDate(publication?.publishedAt ?? measurement?.measuredAt),
    finalText: publication?.finalText ?? '',
    [METRIC_KEYS.LIKES]: measurement?.[METRIC_KEYS.LIKES] ?? 0,
    [METRIC_KEYS.COMMENTS]: measurement?.[METRIC_KEYS.COMMENTS] ?? 0,
    [METRIC_KEYS.REPOSTS]: measurement?.[METRIC_KEYS.REPOSTS] ?? 0,
    [METRIC_KEYS.VIEWS]: measurement?.[METRIC_KEYS.VIEWS] ?? 0,
  });
  const selectedPlatformId = computed({
    get: () => form.platformId?.toString() ?? '',
    set: (value: string) => {
      form.platformId = value ? Number(value) : null;
    },
  });
  const counters = metricDefinitions;

  async function loadPlatforms() {
    platformsLoading.value = true;

    try {
      platforms.value = await $fetch<Platform[]>('/api/backend/platforms');
    } catch (cause) {
      error.value = errorMessage(cause);
    } finally {
      platformsLoading.value = false;
    }
  }

  async function createPlatform() {
    if (addingPlatform.value) return;

    const name = platformName.value.trim();
    if (!name) {
      error.value = 'Введите название площадки.';
      return;
    }

    addingPlatform.value = true;
    error.value = '';

    try {
      const platform = await $fetch<Platform>('/api/backend/platforms', {
        method: 'POST',
        body: { name },
      });

      platforms.value = [...platforms.value, platform].sort((a, b) =>
        a.name.localeCompare(b.name, 'ru'),
      );
      form.platformId = platform.id;
      platformName.value = '';
      isPlatformFormOpen.value = false;
    } catch (cause) {
      error.value = errorMessage(cause);
    } finally {
      addingPlatform.value = false;
    }
  }

  if (props.kind === 'publication') {
    onMounted(() => {
      void loadPlatforms();
    });
  }

  async function submit() {
    if (busy.value) return;
    error.value = '';
    if (props.kind === 'material' && !form.text.trim()) {
      error.value = 'Введите текст материала.';
      return;
    }
    if (props.kind === 'publication' && form.platformId === null) {
      error.value = 'Выберите площадку для публикации.';
      return;
    }
    if (props.kind === 'publication' && platformsLoading.value) {
      error.value = 'Дождитесь загрузки площадок.';
      return;
    }
    if (props.kind === 'publication' && addingPlatform.value) {
      error.value = 'Дождитесь сохранения площадки.';
      return;
    }
    busy.value = true;
    try {
      let body: Record<string, unknown>;
      if (props.kind === 'material') body = { text: form.text.trim() };
      else {
        const date = new Date(form.date);
        if (Number.isNaN(date.getTime())) {
          error.value = 'Укажите корректную дату.';
          return;
        }
        body =
          props.kind === 'publication'
            ? {
                platformId: form.platformId,
                publishedAt: date.toISOString(),
                ...(form.finalText.trim() ? { finalText: form.finalText.trim() } : {}),
              }
            : {
                measuredAt: date.toISOString(),
                [METRIC_KEYS.LIKES]: form[METRIC_KEYS.LIKES],
                [METRIC_KEYS.COMMENTS]: form[METRIC_KEYS.COMMENTS],
                [METRIC_KEYS.REPOSTS]: form[METRIC_KEYS.REPOSTS],
                [METRIC_KEYS.VIEWS]: form[METRIC_KEYS.VIEWS],
              };
      }
      await $fetch(props.endpoint, { method: props.record ? 'PUT' : 'POST', body });
      onSaved();
    } catch (cause) {
      error.value = errorMessage(cause);
    } finally {
      busy.value = false;
    }
  }
  return {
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
  };
}
