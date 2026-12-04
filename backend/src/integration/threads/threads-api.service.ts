import { Injectable } from '@nestjs/common';
import { z } from 'zod';

const graphApiVersion = 'v1.0';
const graphApiUrl = `https://graph.threads.com/${graphApiVersion}`;
const graphOAuthUrl = 'https://graph.threads.com';
const postsPageSize = 100;
const userPostsFields =
  'id,text,timestamp,username,permalink,media_type,media_url,thumbnail_url';

const shortLivedAccessTokenSchema = z.object({
  access_token: z.string().min(1),
  user_id: z.union([z.string(), z.number()]).optional(),
});

const longLivedAccessTokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.coerce.number().positive(),
  user_id: z.union([z.string(), z.number()]).optional(),
});

const profileSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  username: z.string().min(1),
});

const threadsPostSchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  text: z.string().nullish(),
  permalink: z.string().nullish(),
  media_type: z.string().nullish(),
  media_url: z.string().nullish(),
  thumbnail_url: z.string().nullish(),
});

const postsPageSchema = z.object({
  data: z.array(threadsPostSchema),
  paging: z
    .object({
      cursors: z.object({ after: z.string().optional() }).optional(),
    })
    .optional(),
});

const insightsSchema = z.object({
  data: z.array(
    z.object({
      name: z.enum([
        'views',
        'likes',
        'replies',
        'reposts',
        'quotes',
        'shares',
      ]),
      values: z.array(z.object({ value: z.coerce.number().int().min(0) })),
    }),
  ),
});

export type ThreadsPost = z.infer<typeof threadsPostSchema>;
export type ThreadsInsightName =
  'views' | 'likes' | 'replies' | 'reposts' | 'quotes' | 'shares';
export type ThreadsInsights = Map<ThreadsInsightName, number>;

export class ThreadsApiError extends Error {
  constructor(
    readonly httpStatus: number,
    readonly providerCode: number | undefined,
    message: string,
  ) {
    super(message);
    this.name = 'ThreadsApiError';
  }
}

@Injectable()
export class ThreadsApiService {
  async exchangeAuthorizationCode(input: {
    clientId: string;
    clientSecret: string;
    code: string;
    redirectUri: string;
  }) {
    // Короткий токен обмениваем на долгоживущий до записи подключения в базу.
    const formData = new FormData();
    formData.set('client_id', input.clientId);
    formData.set('client_secret', input.clientSecret);
    formData.set('grant_type', 'authorization_code');
    formData.set('redirect_uri', input.redirectUri);
    formData.set('code', input.code);

    const shortLivedToken = await this.postForm(
      `${graphOAuthUrl}/oauth/access_token`,
      formData,
      shortLivedAccessTokenSchema,
    );

    const longLivedToken = await this.get(
      `${graphOAuthUrl}/access_token`,
      {
        grant_type: 'th_exchange_token',
        client_secret: input.clientSecret,
        access_token: shortLivedToken.access_token,
      },
      longLivedAccessTokenSchema,
    );

    return {
      accessToken: longLivedToken.access_token,
      expiresInSeconds: longLivedToken.expires_in,
      providerUserId: String(
        longLivedToken.user_id ?? shortLivedToken.user_id ?? '',
      ),
    };
  }

  async refreshLongLivedToken(accessToken: string) {
    const response = await this.get(
      `${graphOAuthUrl}/refresh_access_token`,
      {
        grant_type: 'th_refresh_token',
        access_token: accessToken,
      },
      longLivedAccessTokenSchema.omit({ user_id: true }),
    );

    return {
      accessToken: response.access_token,
      expiresInSeconds: response.expires_in,
    };
  }

  async getProfile(accessToken: string) {
    return this.get(
      `${graphApiUrl}/me`,
      { fields: 'id,username', access_token: accessToken },
      profileSchema,
    );
  }

  async getPostsPage(input: {
    providerUserId: string;
    accessToken: string;
    after?: string;
  }) {
    // Этот endpoint отдаёт посты профиля. Endpoint /replies намеренно не вызываем.
    const query: Record<string, string> = {
      fields: userPostsFields,
      limit: String(postsPageSize),
      access_token: input.accessToken,
    };

    if (input.after) {
      query.after = input.after;
    }

    return this.get(
      `${graphApiUrl}/${encodeURIComponent(input.providerUserId)}/threads`,
      query,
      postsPageSchema,
    );
  }

  async getPostInsights(postId: string, accessToken: string) {
    // Метрика replies означает ответы, полученные этим постом, а не ответы автора как отдельные записи.
    const insightsUrl = `${graphApiUrl}/${encodeURIComponent(postId)}/insights`;
    let response: z.infer<typeof insightsSchema>;

    try {
      response = await this.get(
        insightsUrl,
        {
          metric: 'views,likes,replies,reposts,quotes,shares',
          access_token: accessToken,
        },
        insightsSchema,
      );
    } catch (error) {
      if (
        !(error instanceof ThreadsApiError) ||
        (error.httpStatus !== 400 && error.providerCode !== 100)
      ) {
        throw error;
      }

      // Если полный набор не принят, повторяем запрос без метрик, которые API может не поддержать.
      response = await this.get(
        insightsUrl,
        {
          metric: 'likes,replies,reposts,quotes',
          access_token: accessToken,
        },
        insightsSchema,
      );
    }

    return new Map(
      response.data.flatMap((insight) => {
        const value = insight.values[0]?.value;
        return value === undefined ? [] : [[insight.name, value] as const];
      }),
    );
  }

  private async postForm<T>(
    url: string,
    body: FormData,
    schema: z.ZodType<T>,
  ): Promise<T> {
    let response: Response;

    try {
      response = await fetch(url, {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new ThreadsApiError(0, undefined, 'Network request failed');
    }

    return this.readResponse(response, schema);
  }

  private async get<T>(
    url: string,
    query: Record<string, string>,
    schema: z.ZodType<T>,
  ): Promise<T> {
    const requestUrl = new URL(url);

    for (const [key, value] of Object.entries(query)) {
      requestUrl.searchParams.set(key, value);
    }

    let response: Response;

    try {
      response = await fetch(requestUrl, {
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new ThreadsApiError(0, undefined, 'Network request failed');
    }

    return this.readResponse(response, schema);
  }

  private async readResponse<T>(
    response: Response,
    schema: z.ZodType<T>,
  ): Promise<T> {
    // Проверяем JSON и HTTP-ошибки Meta до передачи данных в сервис синхронизации.
    let responseBody: unknown;

    try {
      responseBody = await response.json();
    } catch {
      responseBody = undefined;
    }

    if (!response.ok) {
      const providerError = z
        .object({
          error: z
            .object({
              code: z.number().optional(),
              message: z.string().optional(),
            })
            .optional(),
          code: z.number().optional(),
          error_message: z.string().optional(),
        })
        .safeParse(responseBody);

      const providerCode = providerError.success
        ? (providerError.data.error?.code ?? providerError.data.code)
        : undefined;

      throw new ThreadsApiError(
        response.status,
        providerCode,
        providerError.success
          ? (providerError.data.error?.message ??
              providerError.data.error_message ??
              'Threads API request failed')
          : 'Threads API request failed',
      );
    }

    const parsedBody = schema.safeParse(responseBody);

    if (!parsedBody.success) {
      throw new ThreadsApiError(
        response.status,
        undefined,
        'Threads API response has an unexpected shape',
      );
    }

    return parsedBody.data;
  }
}
