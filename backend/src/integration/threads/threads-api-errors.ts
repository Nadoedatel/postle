import {
  BadGatewayException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ThreadsApiError } from './threads-api.service.js';

// Выделяем ошибки разрешений: отсутствие Insights допустимо, а отказ для основного запроса — нет.
export function isThreadsPermissionError(error: ThreadsApiError) {
  return (
    error.httpStatus === 403 || [10, 200].includes(error.providerCode ?? -1)
  );
}

// Переводим ошибки Meta в HTTP-ответы Postle и не отдаём клиенту детали с токеном.
export function toThreadsHttpException(error: unknown) {
  if (!(error instanceof ThreadsApiError)) {
    return error;
  }

  if (error.httpStatus === 401 || error.providerCode === 190) {
    return new UnauthorizedException(
      'Threads отклонил токен. Переподключите аккаунт',
    );
  }

  if (isThreadsPermissionError(error)) {
    return new ForbiddenException(
      'Threads не выдал нужное разрешение. Проверьте permissions приложения и повторно подключите аккаунт',
    );
  }

  const providerCode = error.providerCode ? `, код ${error.providerCode}` : '';
  return new BadGatewayException(
    `Threads API временно недоступен (HTTP ${error.httpStatus}${providerCode})`,
  );
}
