import {
  BadGatewayException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma.service.js';
import {
  ThreadsApiError,
  ThreadsApiService,
  type ThreadsInsights,
  type ThreadsPost,
} from './threads-api.service.js';
import {
  decryptThreadsAccessToken,
  encryptThreadsAccessToken,
} from './token-cipher.js';
import {
  isThreadsPermissionError,
  toThreadsHttpException,
} from './threads-api-errors.js';

const providerName = 'threads';
const tokenRefreshWindowMs = 10 * 24 * 60 * 60 * 1000;

@Injectable()
export class ThreadsSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly threadsApi: ThreadsApiService,
  ) {}

  async syncConnection(connectionId: number) {
    // Читаем список до записи в базу; старые ответы удаляем только после успешной синхронизации постов.
    const connection = await this.prisma.socialConnection.findFirst({
      where: {
        id: connectionId,
        platform: { normalizedName: providerName },
      },
      select: {
        id: true,
        providerUserId: true,
        encryptedAccessToken: true,
        tokenExpiresAt: true,
        platformId: true,
        username: true,
      },
    });

    if (!connection) {
      throw new NotFoundException(
        `Подключение Threads с id ${connectionId} не найдено`,
      );
    }

    const accessToken = await this.getValidAccessToken(connection);
    const posts = await this.getAllPosts(
      connection.providerUserId,
      accessToken,
    );
    const outcomeGroups: PostSyncOutcome[][] = [];

    // Ограничиваем параллельные запросы статистики небольшими пачками.
    for (let index = 0; index < posts.length; index += 5) {
      const currentBatch = posts.slice(index, index + 5);
      const outcomes = await Promise.all(
        currentBatch.map((post) =>
          this.syncPost(post, connection, accessToken),
        ),
      );
      outcomeGroups.push(outcomes);
    }

    const outcomes = outcomeGroups.flat();
    const repliesRemoved = await this.removePreviouslyImportedReplies(
      connection.id,
    );
    const syncedAt = new Date();

    await this.prisma.socialConnection.update({
      where: { id: connection.id },
      data: { lastSyncedAt: syncedAt },
    });

    return {
      connectionId: connection.id,
      username: connection.username,
      syncedAt,
      postsFound: posts.length,
      repliesRemoved,
      publicationsCreated: outcomes.filter((outcome) => outcome.created).length,
      publicationsUpdated: outcomes.filter((outcome) => outcome.updated).length,
      publicationsUnchanged: outcomes.filter((outcome) => outcome.unchanged)
        .length,
      publicationsSkipped: outcomes.filter((outcome) => outcome.skipped).length,
      measurementsAdded: outcomes.filter((outcome) => outcome.measurementAdded)
        .length,
      publicationsWithoutInsights: outcomes.filter(
        (outcome) => outcome.insightsUnavailable,
      ).length,
    };
  }

  private async getValidAccessToken(connection: {
    id: number;
    encryptedAccessToken: string;
    tokenExpiresAt: Date;
  }) {
    // За десять дней до окончания срока обновляем токен заранее, чтобы синхронизация не прервалась.
    const currentToken = decryptThreadsAccessToken(
      connection.encryptedAccessToken,
    );
    const now = new Date();

    if (connection.tokenExpiresAt <= now) {
      throw new UnauthorizedException(
        'Токен Threads истёк. Переподключите аккаунт',
      );
    }

    if (
      connection.tokenExpiresAt.getTime() - now.getTime() >
      tokenRefreshWindowMs
    ) {
      return currentToken;
    }

    try {
      const refreshedToken =
        await this.threadsApi.refreshLongLivedToken(currentToken);
      await this.prisma.socialConnection.update({
        where: { id: connection.id },
        data: {
          encryptedAccessToken: encryptThreadsAccessToken(
            refreshedToken.accessToken,
          ),
          tokenExpiresAt: new Date(
            now.getTime() + refreshedToken.expiresInSeconds * 1000,
          ),
        },
      });

      return refreshedToken.accessToken;
    } catch (error) {
      throw toThreadsHttpException(error);
    }
  }

  private async getAllPosts(providerUserId: string, accessToken: string) {
    // Обходим все страницы по курсору; повторный курсор останавливает цикл, а Map убирает дубли.
    const postsById = new Map<string, ThreadsPost>();
    const cursors = new Set<string>();
    let after: string | undefined;

    while (true) {
      let page: Awaited<ReturnType<ThreadsApiService['getPostsPage']>>;

      try {
        page = await this.threadsApi.getPostsPage({
          providerUserId,
          accessToken,
          after,
        });
      } catch (error) {
        throw toThreadsHttpException(error);
      }

      for (const post of page.data) {
        postsById.set(post.id, post);
      }

      const nextCursor = page.paging?.cursors?.after;

      if (page.data.length === 0 || !nextCursor) {
        break;
      }

      if (cursors.has(nextCursor)) {
        throw new BadGatewayException(
          'Threads API повторила курсор страниц, импорт остановлен',
        );
      }

      cursors.add(nextCursor);
      after = nextCursor;
    }

    return [...postsById.values()];
  }

  private async removePreviouslyImportedReplies(connectionId: number) {
    return this.prisma.$transaction(async (transaction) => {
      // Удаляем только ответы, импортированные этим подключением, не трогая метрики постов.
      const replies = await transaction.publication.findMany({
        where: {
          socialConnectionId: connectionId,
          OR: [
            { isReply: true },
            { replyRootExternalId: { not: null } },
            { replyParentExternalId: { not: null } },
          ],
        },
        select: {
          id: true,
          materialId: true,
          finalText: true,
          publishedAt: true,
          material: { select: { text: true } },
        },
      });

      if (replies.length === 0) {
        return 0;
      }

      const replyIds = replies.map((reply) => reply.id);
      const materialIdsToRemove = replies.flatMap((reply) => {
        const importedText =
          reply.finalText?.trim() ||
          `Ответ Threads от ${reply.publishedAt.toISOString().slice(0, 10)}`;

        return reply.material.text === importedText ? [reply.materialId] : [];
      });

      // Сначала удаляем замеры: в базе они ссылаются на публикацию без каскадного удаления.
      await transaction.statisticalMeasurement.deleteMany({
        where: { publicationId: { in: replyIds } },
      });
      await transaction.publication.deleteMany({
        where: {
          id: { in: replyIds },
          socialConnectionId: connectionId,
          OR: [
            { isReply: true },
            { replyRootExternalId: { not: null } },
            { replyParentExternalId: { not: null } },
          ],
        },
      });

      if (materialIdsToRemove.length > 0) {
        // Удаляем только нетронутые материалы импорта, к которым больше не привязаны публикации.
        await transaction.material.deleteMany({
          where: {
            id: { in: materialIdsToRemove },
            publications: { none: {} },
          },
        });
      }

      return replies.length;
    });
  }

  private async syncPost(
    post: ThreadsPost,
    connection: { id: number; platformId: number },
    accessToken: string,
  ): Promise<PostSyncOutcome> {
    // Ошибка статистики не мешает сохранить сам пост; истёкший или отклонённый токен останавливает синк.
    const normalizedTimestamp = post.timestamp.replace(
      /([+-]\d{2})(\d{2})$/u,
      '$1:$2',
    );
    const publishedAt = new Date(normalizedTimestamp);

    if (Number.isNaN(publishedAt.getTime())) {
      return { skipped: true };
    }

    let insights: ThreadsInsights | undefined;

    try {
      insights = await this.threadsApi.getPostInsights(post.id, accessToken);
    } catch (error) {
      if (error instanceof ThreadsApiError && isThreadsPermissionError(error)) {
        insights = undefined;
      } else if (
        error instanceof ThreadsApiError &&
        (error.httpStatus === 401 || error.providerCode === 190)
      ) {
        throw toThreadsHttpException(error);
      } else {
        insights = undefined;
      }
    }

    // Внешний ID вместе с площадкой служит ключом: повторный запуск обновляет запись вместо дубля.
    return this.prisma.$transaction(async (transaction) => {
      const existingPublication = await transaction.publication.findUnique({
        where: {
          platformId_externalId: {
            platformId: connection.platformId,
            externalId: post.id,
          },
        },
        select: {
          id: true,
          publishedAt: true,
          finalText: true,
          permalink: true,
          mediaType: true,
          mediaUrl: true,
          socialConnectionId: true,
          isReply: true,
          replyRootExternalId: true,
          replyParentExternalId: true,
        },
      });

      const publicationData = {
        publishedAt,
        finalText: post.text ?? null,
        permalink: post.permalink ?? null,
        mediaType: post.media_type ?? null,
        mediaUrl: post.media_url ?? post.thumbnail_url ?? null,
        socialConnectionId: connection.id,
        isReply: false,
        replyRootExternalId: null,
        replyParentExternalId: null,
      };
      let publicationId: number;
      let created = false;
      let updated = false;

      if (existingPublication) {
        publicationId = existingPublication.id;
        updated =
          existingPublication.publishedAt.getTime() !==
            publicationData.publishedAt.getTime() ||
          existingPublication.finalText !== publicationData.finalText ||
          existingPublication.permalink !== publicationData.permalink ||
          existingPublication.mediaType !== publicationData.mediaType ||
          existingPublication.mediaUrl !== publicationData.mediaUrl ||
          existingPublication.socialConnectionId !== connection.id ||
          existingPublication.isReply !== publicationData.isReply ||
          existingPublication.replyRootExternalId !==
            publicationData.replyRootExternalId ||
          existingPublication.replyParentExternalId !==
            publicationData.replyParentExternalId;

        if (updated) {
          await transaction.publication.update({
            where: { id: existingPublication.id },
            data: publicationData,
          });
        }
      } else {
        const materialText =
          post.text?.trim() ||
          `Публикация Threads от ${publishedAt.toISOString().slice(0, 10)}`;
        const publication = await transaction.publication.create({
          data: {
            publishedAt: publicationData.publishedAt,
            finalText: publicationData.finalText,
            permalink: publicationData.permalink,
            mediaType: publicationData.mediaType,
            mediaUrl: publicationData.mediaUrl,
            isReply: publicationData.isReply,
            replyRootExternalId: publicationData.replyRootExternalId,
            replyParentExternalId: publicationData.replyParentExternalId,
            externalId: post.id,
            platform: { connect: { id: connection.platformId } },
            socialConnection: { connect: { id: connection.id } },
            material: { create: { text: materialText } },
          },
          select: { id: true },
        });

        publicationId = publication.id;
        created = true;
      }

      const measurementAdded = insights
        ? await this.saveMeasurement(transaction, publicationId, insights)
        : false;

      return {
        created,
        updated,
        unchanged: !created && !updated,
        measurementAdded,
        insightsUnavailable: !insights || !this.hasInsights(insights),
      };
    });
  }

  private async saveMeasurement(
    transaction: Prisma.TransactionClient,
    publicationId: number,
    insights: ThreadsInsights,
  ) {
    // В API это replies, в нашей модели — comments: сколько ответов получил пост.
    // Список доступных метрик хранится отдельно, чтобы неизвестное значение не принять за ноль.
    const availableMetrics = [...insights.keys()].map((metric) =>
      metric === 'replies' ? 'comments' : metric,
    );

    if (!this.hasInsights(insights)) {
      return false;
    }

    const measurementData = {
      measuredAt: new Date(),
      views: insights.get('views') ?? 0,
      likes: insights.get('likes') ?? 0,
      comments: insights.get('replies') ?? 0,
      reposts: insights.get('reposts') ?? 0,
      quotes: insights.get('quotes') ?? 0,
      shares: insights.get('shares') ?? 0,
      source: 'THREADS',
      availableMetrics,
    };
    const previousMeasurement =
      await transaction.statisticalMeasurement.findFirst({
        where: { publicationId, source: 'THREADS' },
        orderBy: [{ measuredAt: 'desc' }, { id: 'desc' }],
      });
    const availableMetricsDidChange =
      previousMeasurement?.availableMetrics.slice().sort().join(',') !==
      availableMetrics.slice().sort().join(',');
    const valuesDidChange =
      !previousMeasurement ||
      previousMeasurement.views !== measurementData.views ||
      previousMeasurement.likes !== measurementData.likes ||
      previousMeasurement.comments !== measurementData.comments ||
      previousMeasurement.reposts !== measurementData.reposts ||
      previousMeasurement.quotes !== measurementData.quotes ||
      previousMeasurement.shares !== measurementData.shares;

    if (!valuesDidChange && !availableMetricsDidChange) {
      return false;
    }

    // Историю замеров пополняем только при изменении цифр или списка доступных метрик.
    await transaction.statisticalMeasurement.create({
      data: { ...measurementData, publicationId },
    });

    return true;
  }

  private hasInsights(insights: ThreadsInsights) {
    return insights.size > 0;
  }
}

interface PostSyncOutcome {
  created?: boolean;
  updated?: boolean;
  unchanged?: boolean;
  skipped?: boolean;
  measurementAdded?: boolean;
  insightsUnavailable?: boolean;
}
