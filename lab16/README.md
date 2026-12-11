# Лабораторная работа №16 — Express.js

Сервер на Express.js: HTML-страницы, REST API библиотеки, middleware, JWT-аутентификация, Swagger.

## Запуск

```bash
npm install
npm run lab16
```

Сервер: http://localhost:3000
Swagger: http://localhost:3000/api-docs

Порт можно изменить: `PORT=4000 npm run lab16` (PowerShell: `$env:PORT=4000; npm run lab16`).

## Демонстрационные пользователи

| Роль | Email | Пароль |
|------|-------|--------|
| Администратор | `admin@library.ru` | `admin12345` |
| Читатель | `reader@library.ru` | `reader12345` |

Получение токена:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@library.ru","password":"admin12345"}'
```

Далее токен передаётся в заголовке: `Authorization: Bearer <token>`.

## Маршруты

### Страницы (без авторизации)
- `GET /` — главная страница с информацией о ЛР, группе, дате/времени и списком маршрутов
- `GET /about` — информация о разработчике
- `GET /contacts` — контакты
- `GET /api-docs` — Swagger UI
- `GET /error`, `GET /async-error` — проверка обработчика ошибок

### Аутентификация
- `POST /auth/register` — `{ email, password, name }`
- `POST /auth/login` — `{ email, password }` → JWT

### Книги (JWT обязателен)
- `GET /api/books` — фильтры `?author=&year=&yearFrom=&yearTo=&search=`, сортировка `?sort=title|-year`, пагинация `?page=&limit=`
- `GET /api/books/search?author=Толстой`
- `GET /api/books/stats`
- `GET /api/books/:id` — книга с отзывами
- `POST /api/books` — только администратор
- `PUT /api/books/:id`
- `DELETE /api/books/:id` — только администратор
- `POST /api/books/:id/reviews` — `{ rating, comment }`
- `GET /api/books/export?format=csv|json`
- `POST /api/books/import` — multipart/form-data, поле `file` (CSV)
- `GET /api/books/recommendations?genre=фантастика&limit=5`
- `GET /api/books/available`

### Администрирование (JWT + роль admin)
- `GET /api/admin/users`
- `DELETE /api/admin/users/:id`

## Реализованные middleware

- **Logger** — время, метод, путь, статус и длительность запроса в консоль и `lab16/logs/requests.log`; изменяющие операции пишутся в `operations.log`.
- **Compression** — gzip/deflate через пакет `compression`.
- **Rate limiter** — 100 запросов в минуту с IP, заголовки `X-RateLimit-*`, при превышении — `429`.
- **Error handler** — единый JSON-формат `{ "error": "...", "status": 404 }`.
- **JWT auth** — проверка токена и роли администратора.
- **Кэш** — in-memory кэш GET-ответов на 5 минут, заголовок `X-Cache: HIT|MISS`, сбрасывается после изменений.

## Тестовые данные

При старте создаётся 100 книг. Данные детерминированно генерируются из номера группы `ББМО-01-23`
(генератор `mulberry32` с зерном от хеша строки группы), у каждой книги уникальный ISBN,
жанр, годы издания и сведения о наличии экземпляров.

## Логи

`lab16/logs/requests.log` и `lab16/logs/operations.log` создаются автоматически.
