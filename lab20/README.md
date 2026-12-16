# Лабораторная работа №20 — объект HTTP Request

HTTP-серверы на чистом модуле `http` (без Express и Koa): маршрутизация, заголовки,
тело запроса, REST API, middleware, статика, кэш, HTTPS и стриминг.

## Запуск

```bash
node lab20/http-server.js
node lab20/http-headers.js
node lab20/http-body.js
node lab20/http-router.js
node lab20/http-advanced.js
```

или через npm: `npm run lab20:task1` … `npm run lab20:task5`.

Порт задаётся переменной `PORT` (по умолчанию 3000), HTTPS-порт — `HTTPS_PORT` (по умолчанию 3443).

## Задания

- `http-server.js` (задание 1) — базовый сервер: `GET /`, `GET /about`, HTML-404 и логирование запросов.
- `http-headers.js` (задание 2) — чтение `request.headers`, `GET /headers`, установка заголовков и `setHeader`/`getHeader`/`hasHeader`/`removeHeader`, `GET /headers/check`.
- `http-body.js` (задание 3) — чтение тела через события `data`/`end`, `POST /echo` (JSON, text, binary), `POST /form`, лимит 1 МБ с ответом 413.
- `http-router.js` (задание 4) — таблица маршрутов `{ method, pattern, handler }`, параметры пути и query, REST API студентов (`/api/students`), 404 и 405.
- `http-advanced.js` (задание 5) — цепочка middleware, статика с MIME/ETag/304 и защитой от path traversal, кэш 60 секунд, HTTPS с самоподписанным сертификатом, стриминг `/stream`, метрики `/metrics`, `access.log` и корректное завершение.

## Примеры

```bash
curl http://localhost:3000/
curl -I http://localhost:3000/static/style.css
curl --path-as-is http://localhost:3000/static/../secret.txt   # 403
curl -k https://localhost:3443/
curl http://localhost:3000/metrics
```

Для задания 5 самоподписанный сертификат генерируется через openssl (берётся из Git for Windows)
в `lab20/certs/`. Служебные файлы (`certs/`, `tmp/`, `access.log`) добавлены в `.gitignore`.

Демонстрационная автоостановка сервера:

```bash
node lab20/http-advanced.js --exit-after 5000
```
