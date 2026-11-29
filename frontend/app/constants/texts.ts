/** Shared action labels and publication-card messages. */
export const ACTION_LABELS = {
  EXPAND_TEXT: 'Читать полностью',
  COLLAPSE_TEXT: 'Свернуть текст',
  EDIT_DELETE: 'Редактировать / удалить',
  SOURCE_MATERIAL: 'Исходный материал',
  RECORD_STATISTICS: 'Записать статистику',
  HISTORY: 'История',
  EDIT: 'Редактировать',
  CHANGE: 'Изменить',
  DELETE: 'Удалить',
  CANCEL: 'Отмена',
  SAVE: 'Сохранить',
  SAVING: 'Сохраняем…',
  DELETING: 'Удаляем…',
  RETRY: 'Повторить',
  REFRESH: 'Обновить',
  ADD_MEASUREMENT: 'Добавить замер',
  PUBLICATION_ACTIONS: 'Действия с публикацией',
  CLOSE_PUBLICATION: 'Закрыть публикацию',
} as const;

export const BOARD_MESSAGES = {
  FILTERED_TOTALS: 'Итоги поиска',
  STATISTICS_ERROR: 'Не удалось получить статистику',
  NO_STATISTICS: 'Нет статистики',
  RECENT_MEASUREMENT: 'Замер менее часа назад',
  DELTA_TITLE: 'Изменение с предыдущего замера',
  DELTA_CAPTION: 'Прирост — с предыдущего замера',
  RETRY_STATISTICS: 'Повторите загрузку доски, чтобы получить показатели.',
  FIRST_MEASUREMENT: 'Запишите первые показатели — здесь появится результат поста.',
} as const;
