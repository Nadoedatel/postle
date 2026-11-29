export const METRIC_KEYS = {
  VIEWS: 'views',
  LIKES: 'likes',
  COMMENTS: 'comments',
  REPOSTS: 'reposts',
} as const;

export type MetricKey = (typeof METRIC_KEYS)[keyof typeof METRIC_KEYS];

/** Labels and stable keys shared by publication cards and statistics forms. */
export const metricDefinitions = [
  { key: METRIC_KEYS.VIEWS, label: 'Просмотры' },
  { key: METRIC_KEYS.LIKES, label: 'Лайки' },
  { key: METRIC_KEYS.COMMENTS, label: 'Комментарии' },
  { key: METRIC_KEYS.REPOSTS, label: 'Репосты' },
] as const;
