# Nuxt Minimal Starter

Look at the [Nuxt documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Make sure to install dependencies:

```bash
# npm
npm install

# pnpm
pnpm install

# yarn
yarn install

# bun
bun install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
# npm
npm run dev

# pnpm
pnpm dev

# yarn
yarn dev

# bun
bun run dev
```

## Production

Build the application for production:

```bash
# npm
npm run build

# pnpm
pnpm build

# yarn
yarn build

# bun
bun run build
```

Locally preview production build:

```bash
# npm
npm run preview

# pnpm
pnpm preview

# yarn
yarn preview

# bun
bun run preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

### Проверки фронтенда

В `frontend` доступны `npm run lint`, `npm run format:check`, `npm run typecheck` и `npm run build`. Для автоформатирования — `npm run format`. ESLint проверяет Vue/TypeScript, Prettier задаёт единое оформление. Настройки согласованы между собой.

Компоненты находятся в `app/components`, загрузка доски — в `app/composables/usePlatformBoard.ts`, типы — в `app/types`, форматирование данных — в `app/utils`, общие метрики — в `app/constants`. Стили разделены в `app/assets`; локальные стили карточки находятся внутри `BoardPost.vue` и используют `scoped`.
