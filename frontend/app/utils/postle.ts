export function errorMessage(error: unknown): string {
  const data = (
    error as {
      data?: { message?: string | string[]; statusMessage?: string; statusCode?: number };
    }
  )?.data;
  if (Array.isArray(data?.message)) return data.message.join('. ');
  const message = data?.message || data?.statusMessage;
  if (
    (typeof message === 'string' && message.trim().toLowerCase() === 'internal server error') ||
    (data?.statusCode !== undefined && data.statusCode >= 500 && !message)
  )
    return 'На сервере произошла ошибка. Попробуйте ещё раз чуть позже.';
  return message || 'Не удалось выполнить запрос. Проверьте подключение и повторите.';
}

export function publicationPlatformName(publication: {
  platform?: { name?: string | null } | null;
}): string {
  return publication.platform?.name?.trim() || 'Без площадки';
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}
