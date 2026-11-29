<script setup lang="ts">
import { errorMessage, type EditorKind, type Material, type Publication, type Measurement } from '~/types/postle';
const props = defineProps<{ kind: EditorKind; endpoint: string; record?: Material | Publication | Measurement }>();
const emit = defineEmits<{ saved: []; cancel: [] }>();
const busy = ref(false);
const error = ref('');
const record = props.record as Partial<Material & Publication & Measurement> | undefined;
function localDate(value?: string) {
  const date = value ? new Date(value) : new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const form = reactive({
  text: record?.text ?? '', namePlatform: record?.namePlatform ?? '',
  date: localDate(record?.publishedAt ?? record?.measuredAt), finalText: record?.finalText ?? '',
  likes: record?.likes ?? 0, comments: record?.comments ?? 0, reposts: record?.reposts ?? 0, views: record?.views ?? 0,
});
const counters = [{ key: 'views', label: 'Просмотры' }, { key: 'likes', label: 'Лайки' }, { key: 'comments', label: 'Комментарии' }, { key: 'reposts', label: 'Репосты' }] as const;
async function submit() {
  if (busy.value) return;
  error.value = '';
  if (props.kind === 'material' && !form.text.trim()) { error.value = 'Введите текст материала.'; return; }
  if (props.kind === 'publication' && !form.namePlatform.trim()) { error.value = 'Введите название площадки.'; return; }
  busy.value = true;
  try {
    let body: Record<string, unknown>;
    if (props.kind === 'material') body = { text: form.text.trim() };
    else {
      const date = new Date(form.date);
      if (Number.isNaN(date.getTime())) throw new Error('invalid date');
      body = props.kind === 'publication'
        ? { namePlatform: form.namePlatform.trim(), publishedAt: date.toISOString(), ...(form.finalText.trim() ? { finalText: form.finalText.trim() } : {}) }
        : { measuredAt: date.toISOString(), likes: form.likes, comments: form.comments, reposts: form.reposts, views: form.views };
    }
    await $fetch(props.endpoint, { method: props.record ? 'PUT' : 'POST', body });
    emit('saved');
  } catch (cause) { error.value = errorMessage(cause); }
  finally { busy.value = false; }
}
</script>

<template>
  <form :aria-label="kind" class="editor" @submit.prevent="submit">
    <fieldset :disabled="busy">
      <legend>{{ record ? 'Редактирование' : 'Новая запись' }}</legend>
      <label v-if="kind === 'material'">Текст материала<textarea name="text" v-model="form.text" required maxlength="1000" rows="6" autofocus /></label>
      <template v-if="kind === 'publication'">
        <label>Площадка<input name="namePlatform" v-model="form.namePlatform" required maxlength="1000" placeholder="Например, Telegram" /></label>
        <label>Текст публикации <span class="muted">· необязательно</span><textarea name="finalText" v-model="form.finalText" maxlength="1000" rows="4" /></label>
      </template>
      <label v-if="kind !== 'material'">{{ kind === 'publication' ? 'Дата публикации' : 'Дата замера' }}<input name="date" v-model="form.date" type="datetime-local" required /><small>Ваше местное время</small></label>
      <div v-if="kind === 'measurement'" class="counter-inputs">
        <label v-for="counter in counters" :key="counter.key">{{ counter.label }}<input :name="counter.key" v-model.number="form[counter.key]" type="number" required min="0" max="2147483647" step="1" /></label>
      </div>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div class="actions"><button class="primary" type="submit">{{ busy ? 'Сохраняем…' : 'Сохранить' }}</button><button type="button" @click="emit('cancel')">Отмена</button></div>
    </fieldset>
  </form>
</template>
