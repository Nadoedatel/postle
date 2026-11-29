<script setup lang="ts">
import { ACTION_LABELS } from '~/constants/texts';
import type { Measurement } from '~/types/postle';
import { formatDate } from '~/utils/postle';
import { Trash2 } from '@lucide/vue';
defineProps<{ measurements: Measurement[]; platform: string }>();
const emit = defineEmits<{ edit: [item: Measurement]; remove: [id: number] }>();
</script>
<template>
  <div
    class="table-scroll"
    tabindex="0"
    role="region"
    aria-label="История замеров"
  >
    <table>
      <caption class="sr-only">
        История статистики
        {{ platform }}
      </caption>
      <thead>
        <tr>
          <th scope="col">Дата</th>
          <th scope="col">Просмотры</th>
          <th scope="col">Лайки</th>
          <th scope="col">Комментарии</th>
          <th scope="col">Репосты</th>
          <th scope="col">Действия</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="item in [...measurements].reverse()"
          :key="item.id"
        >
          <td>{{ formatDate(item.measuredAt) }}</td>
          <td>{{ item.views }}</td>
          <td>{{ item.likes }}</td>
          <td>{{ item.comments }}</td>
          <td>{{ item.reposts }}</td>
          <td>
            <div class="actions">
              <button @click="emit('edit', item)">{{ ACTION_LABELS.CHANGE }}</button>
              <button
                class="danger-text"
                @click="emit('remove', item.id)"
              >
                <Trash2 />
                {{ ACTION_LABELS.DELETE }}
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
