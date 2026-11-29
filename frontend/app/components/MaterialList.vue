<script setup lang="ts">
import type { Material } from '~/types/postle';
const props = defineProps<{ materials: Material[]; selectedId: number | null; pending: boolean }>();
const emit = defineEmits<{ select: [id: number] }>();
const query = ref('');
const filtered = computed(() =>
  props.materials.filter((item) => item.text.toLowerCase().includes(query.value.toLowerCase())),
);
</script>
<template>
  <section
    class="material-list"
    aria-label="Список материалов"
  >
    <label>
      <span class="sr-only">Поиск материалов</span>
      <input
        v-model="query"
        type="search"
        placeholder="Поиск по тексту…"
      />
    </label>
    <p class="list-count">{{ filtered.length }} материалов</p>
    <button
      v-for="item in filtered"
      :key="item.id"
      class="material-item"
      :class="{ active: item.id === selectedId }"
      :aria-pressed="item.id === selectedId"
      @click="emit('select', item.id)"
    >
      <span class="eyebrow">МАТЕРИАЛ #{{ item.id }}</span>
      <span class="material-preview">{{ item.text }}</span>
      <span class="item-footer">Открыть материал ↗</span>
    </button>
    <p
      v-if="!filtered.length && !pending"
      class="muted small"
    >
      {{ query ? 'Ничего не найдено' : 'Здесь появятся ваши материалы' }}
    </p>
  </section>
</template>
