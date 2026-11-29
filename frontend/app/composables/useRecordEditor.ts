import { MILLISECONDS_PER_MINUTE } from '~/constants/editor';
import { METRIC_KEYS, metricDefinitions } from '~/constants/metrics';
import { errorMessage } from '~/utils/postle';
import type { EditorKind, Material, Publication, Measurement } from '~/types/postle';

/** Manages form defaults, payload conversion and persistence for a single editor instance. */
export function useRecordEditor(
  props: { kind: EditorKind; endpoint: string; record?: Material | Publication | Measurement },
  onSaved: () => void,
) {
  const busy = ref(false);
  const error = ref('');
  const record = props.record;
  const material = record && 'text' in record ? record : undefined;
  const publication = record && 'namePlatform' in record ? record : undefined;
  const measurement = record && 'measuredAt' in record ? record : undefined;
  function localDate(value?: string) {
    const date = value ? new Date(value) : new Date();
    return new Date(date.getTime() - date.getTimezoneOffset() * MILLISECONDS_PER_MINUTE)
      .toISOString()
      .slice(0, 16);
  }
  const form = reactive({
    text: material?.text ?? '',
    namePlatform: publication?.namePlatform ?? '',
    date: localDate(publication?.publishedAt ?? measurement?.measuredAt),
    finalText: publication?.finalText ?? '',
    [METRIC_KEYS.LIKES]: measurement?.[METRIC_KEYS.LIKES] ?? 0,
    [METRIC_KEYS.COMMENTS]: measurement?.[METRIC_KEYS.COMMENTS] ?? 0,
    [METRIC_KEYS.REPOSTS]: measurement?.[METRIC_KEYS.REPOSTS] ?? 0,
    [METRIC_KEYS.VIEWS]: measurement?.[METRIC_KEYS.VIEWS] ?? 0,
  });
  const counters = metricDefinitions;
  async function submit() {
    if (busy.value) return;
    error.value = '';
    if (props.kind === 'material' && !form.text.trim()) {
      error.value = 'Введите текст материала.';
      return;
    }
    if (props.kind === 'publication' && !form.namePlatform.trim()) {
      error.value = 'Введите название площадки.';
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
                namePlatform: form.namePlatform.trim(),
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
  return { busy, error, form, counters, submit };
}
