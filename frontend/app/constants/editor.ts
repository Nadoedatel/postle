/** API limits shared by the frontend forms. Keep in sync with backend Zod schemas. */
export const TEXT_MAX_LENGTH = 1000;
export const PLATFORM_NAME_MAX_LENGTH = 50;
export const COUNTER_MAX_VALUE = 2147483647;
export const MILLISECONDS_PER_MINUTE = 60_000;
export const MILLISECONDS_PER_HOUR = 3_600_000;
export const HOURS_PER_DAY = 24;
export const EDITOR_LABELS = {
  material: 'Материал',
  publication: 'Публикация',
  measurement: 'Статистика публикации',
} as const;
