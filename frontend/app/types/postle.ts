export interface Material { id: number; text: string }
export interface Publication { id: number; materialId: number; namePlatform: string; publishedAt: string; finalText: string | null }
export interface Measurement { id: number; publicationId: number; measuredAt: string; likes: number; comments: number; reposts: number; views: number }
export type EditorKind = 'material' | 'publication' | 'measurement';
export function errorMessage(error: unknown): string {
  const data = (error as { data?: { message?: string | string[]; statusMessage?: string } })?.data;
  if (Array.isArray(data?.message)) return data.message.join('. ');
  return data?.message || data?.statusMessage || 'Не удалось выполнить запрос. Проверьте подключение и повторите.';
}
export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
