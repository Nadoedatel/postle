import { Eye, Heart, MessageCircle, Repeat2 } from '@lucide/vue';

import { METRIC_KEYS } from './metrics';

export const metricIcons = {
  [METRIC_KEYS.VIEWS]: Eye,
  [METRIC_KEYS.LIKES]: Heart,
  [METRIC_KEYS.COMMENTS]: MessageCircle,
  [METRIC_KEYS.REPOSTS]: Repeat2,
};
