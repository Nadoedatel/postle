import type { MetricKey } from '~/constants/metrics';

export interface Material {
  id: number;
  text: string;
}
export interface Platform {
  id: number;
  name: string;
}
export interface Publication {
  id: number;
  materialId: number;
  platformId: number;
  platform: Platform;
  publishedAt: string;
  finalText: string | null;
}
export type Measurement = Record<MetricKey, number> & {
  id: number;
  publicationId: number;
  measuredAt: string;
  availableMetrics?: string[];
};
export type EditorKind = 'material' | 'publication' | 'measurement';
export interface BoardEntry {
  publication: Publication;
  material: Material;
  latest: Measurement | null;
  previous: Measurement | null;
  failed: boolean;
}
