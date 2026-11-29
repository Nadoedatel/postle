# Postle

Приложение для аналитики публикаций. Стек: Nuxt, NestJS, PostgreSQL.

## Запуск

Создайте `backend/.env` с настройками PostgreSQL: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`.

Из корня проекта запустите базу:

```bash
docker compose up -d
```

В папке `backend` установите зависимости, примените миграцию и запустите сервер:

```bash
npm install
npx prisma migrate dev
npx prisma generate
PORT=3001 npm run start:dev
```

В папке `frontend` установите зависимости и запустите Nuxt:

```bash
npm install
npm run dev
```

Nuxt: `http://localhost:3000` · NestJS: `http://localhost:3001`.

## API материалов

- `GET /materials` — получить список материалов.
- `POST /materials` — создать материал. Тело запроса: `{ "text": "Текст материала" }`.
- `GET /materials/test` — тестовый маршрут для получения списка материалов.

Например, после запуска NestJS можно создать материал:

```bash
curl -X POST http://localhost:3001/materials \
  -H 'Content-Type: application/json' \
  -d '{"text":"Мой первый материал"}'
```

Затем получить список:

```bash
curl http://localhost:3001/materials
```

## Интерфейс Postle

Материалы, публикации и замеры доступны на главном экране Nuxt. Для каждой сущности есть создание, изменение и удаление. Последние показатели выбираются по дате замера. В формах используется местное время, в API отправляется UTC.

Используйте Node.js 22. Запустите backend на порту 3001, затем `npm run dev` в `frontend`. Запросы идут через серверный прокси Nuxt `/api/backend/…`. Для другого адреса backend задайте переменную окружения фронтенда `NUXT_API_BASE=http://localhost:3000`.

Перед удалением публикации нужно удалить её замеры; перед удалением материала — публикации.
