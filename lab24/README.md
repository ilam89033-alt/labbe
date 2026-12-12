# Лабораторная работа №24 — REST API пользователей (Koa.js + MongoDB)

Полноценный REST API для работы с пользователями: CRUD, валидация, пагинация,
фильтры, поиск, статистика, JWT-аутентификация с refresh-токенами, роли,
Swagger-документация, тесты, метрики, WebSocket-уведомления и Docker.

## Запуск

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm run db               # локальный MongoDB (если не установлен)
npm run migrate          # индексы и миграции
npm run seed             # демонстрационные данные
npm start                # http://localhost:3000
```

Демо-аккаунты после `npm run seed`:
- `admin@example.com` / `admin12345` (роль admin)
- `moderator@example.com` / `moder12345` (роль moderator)

Swagger UI: `http://localhost:3000/api-docs`

## API

| Метод | Путь | Доступ |
|---|---|---|
| GET | `/api/users` | публично (пагинация, фильтры, сортировка) |
| GET | `/api/users/search?q=` | публично |
| GET | `/api/users/stats` | публично |
| GET | `/api/users/export` | публично (CSV) |
| GET | `/api/users/:id` | публично |
| POST | `/api/users` | токен |
| PUT | `/api/users/:id` | владелец или admin |
| DELETE | `/api/users/:id` | владелец или admin (soft delete) |
| POST | `/api/auth/register` | публично |
| POST | `/api/auth/login` | публично |
| POST | `/api/auth/refresh` | публично |
| POST | `/api/auth/logout` | публично |
| GET | `/api/admin/users` | только admin |
| GET | `/health`, `/ready`, `/metrics` | публично |

`X-Group: ББМО-01-23` добавляется к каждому ответу.

## Тесты

```bash
npm test               # Jest + supertest + mongodb-memory-server
npm run test:coverage  # с покрытием
npm run lint           # ESLint
```

## Docker

```bash
docker compose -f docker/docker-compose.yml up --build
```

## Структура

```
src/
  app.js                 точка входа и сборка Koa-приложения
  db.js                  подключение к MongoDB
  config.js              переменные окружения
  errors.js              классы ошибок
  metrics.js             Prometheus-метрики
  events.js              шина событий для WebSocket
  models/user.js         модель User (MongoDB + Joi)
  services/              userService, authService, mailService
  controllers/           userController, authController, adminController
  middleware/            db, error, logger, validation, auth, rateLimit, metrics, xGroup
  routes/                users, auth, admin, system
  docs/swagger.js        OpenAPI-спецификация
tests/
  unit/ integration/ e2e/
docker/                  Dockerfile и docker-compose.yml
scripts/                 mongo-server, migrate, seed, ws-client
.github/workflows/ci.yml CI/CD
```
