import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma.service.js';
import { ThreadsApiService } from './threads-api.service.js';
import {
  assertThreadsTokenEncryptionKey,
  encryptThreadsAccessToken,
} from './token-cipher.js';
import type { ThreadsCallbackDto } from './dto/threads-callback.dto.js';
import { toThreadsHttpException } from './threads-api-errors.js';

const providerName = 'threads';
const platformName = 'Threads';
const oauthStateLifetimeMs = 10 * 60 * 1000;

@Injectable()
export class ThreadsConnectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly threadsApi: ThreadsApiService,
  ) {}

  async getAuthorizationUrl() {
    const credentials = this.getAppCredentials();
    assertThreadsTokenEncryptionKey();

    // Сохраняем только хеш одноразового state: callback сможет доказать, что его начал Postle.
    const state = randomBytes(32).toString('base64url');
    const now = new Date();

    await this.prisma.oAuthState.deleteMany({
      where: {
        provider: providerName,
        expiresAt: { lte: now },
      },
    });
    await this.prisma.oAuthState.create({
      data: {
        provider: providerName,
        stateHash: this.hashState(state),
        expiresAt: new Date(now.getTime() + oauthStateLifetimeMs),
      },
    });

    const authorizationUrl = new URL('https://threads.com/oauth/authorize');
    authorizationUrl.searchParams.set('client_id', credentials.clientId);
    authorizationUrl.searchParams.set('redirect_uri', credentials.redirectUri);
    authorizationUrl.searchParams.set(
      'scope',
      'threads_basic,threads_manage_insights',
    );
    authorizationUrl.searchParams.set('response_type', 'code');
    authorizationUrl.searchParams.set('state', state);

    return authorizationUrl.toString();
  }

  async completeAuthorization(query: ThreadsCallbackDto) {
    if (query.error) {
      throw new BadRequestException(
        query.error_description ?? 'Подключение Threads было отменено',
      );
    }

    if (!query.code || !query.state) {
      throw new BadRequestException(
        'В ответе Threads не хватает кода авторизации или state',
      );
    }

    // Удаляем state при проверке, чтобы истёкшую или уже использованную ссылку нельзя было повторить.
    const now = new Date();
    const consumedState = await this.prisma.oAuthState.deleteMany({
      where: {
        provider: providerName,
        stateHash: this.hashState(query.state),
        expiresAt: { gt: now },
      },
    });

    if (consumedState.count !== 1) {
      throw new BadRequestException(
        'Ссылка подключения Threads истекла или уже использована. Начните подключение заново',
      );
    }

    const credentials = this.getAppCredentials();
    let oauthToken: Awaited<
      ReturnType<ThreadsApiService['exchangeAuthorizationCode']>
    >;
    let profile: Awaited<ReturnType<ThreadsApiService['getProfile']>>;

    try {
      // Threads сначала выдаёт короткоживущий токен; для работы сохраняем долгоживущий.
      oauthToken = await this.threadsApi.exchangeAuthorizationCode({
        ...credentials,
        code: query.code,
      });
      profile = await this.threadsApi.getProfile(oauthToken.accessToken);
    } catch (error) {
      throw toThreadsHttpException(error);
    }

    // Профиль и подключение создаём или обновляем по уникальному ID пользователя Threads.
    const platform = await this.prisma.platform.upsert({
      where: { normalizedName: providerName },
      create: { name: platformName, normalizedName: providerName },
      update: {},
      select: { id: true },
    });
    const connection = await this.prisma.socialConnection.upsert({
      where: {
        platformId_providerUserId: {
          platformId: platform.id,
          providerUserId: profile.id,
        },
      },
      create: {
        platformId: platform.id,
        providerUserId: profile.id,
        username: profile.username,
        encryptedAccessToken: encryptThreadsAccessToken(oauthToken.accessToken),
        tokenExpiresAt: new Date(
          now.getTime() + oauthToken.expiresInSeconds * 1000,
        ),
      },
      update: {
        username: profile.username,
        encryptedAccessToken: encryptThreadsAccessToken(oauthToken.accessToken),
        tokenExpiresAt: new Date(
          now.getTime() + oauthToken.expiresInSeconds * 1000,
        ),
      },
      select: {
        id: true,
        providerUserId: true,
        username: true,
        tokenExpiresAt: true,
      },
    });

    return {
      message: 'Аккаунт Threads подключён',
      connection,
    };
  }

  getConnections() {
    return this.prisma.socialConnection.findMany({
      where: { platform: { normalizedName: providerName } },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        providerUserId: true,
        username: true,
        tokenExpiresAt: true,
        lastSyncedAt: true,
        createdAt: true,
        platform: { select: { id: true, name: true } },
      },
    });
  }

  async disconnect(connectionId: number) {
    const connection = await this.prisma.socialConnection.findFirst({
      where: {
        id: connectionId,
        platform: { normalizedName: providerName },
      },
      select: { id: true, username: true },
    });

    if (!connection) {
      throw new NotFoundException(
        `Подключение Threads с id ${connectionId} не найдено`,
      );
    }

    await this.prisma.socialConnection.delete({
      where: { id: connectionId },
    });

    return {
      id: connection.id,
      username: connection.username,
      disconnected: true,
    };
  }

  private getAppCredentials() {
    const clientId = process.env.THREADS_APP_ID?.trim();
    const clientSecret = process.env.THREADS_APP_SECRET?.trim();
    const redirectUri = process.env.THREADS_REDIRECT_URI?.trim();

    if (!clientId || !clientSecret || !redirectUri) {
      throw new ServiceUnavailableException(
        'Для подключения Threads задайте THREADS_APP_ID, THREADS_APP_SECRET и THREADS_REDIRECT_URI в backend/.env',
      );
    }

    return { clientId, clientSecret, redirectUri };
  }

  private hashState(state: string) {
    return createHash('sha256').update(state).digest('hex');
  }
}
