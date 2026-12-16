# Лабораторная работа №23 — MongoDB средствами Node.js

Скрипты заданий 1–4 (драйвер `mongodb` + `dotenv`) и микросервис на Koa.js (задание 5).

## Подготовка

1. Установить зависимости:
   ```bash
   npm install
   ```
2. Скопировать `.env.example` в `.env` и указать параметры подключения.
3. Запустить локальный MongoDB (в репозитории есть скрипт, который поднимает реальный
   `mongod` с replica set `rs0` через `mongodb-memory-server`):
   ```bash
   npm run db
   ```
   Для replica set нужны транзакции и Change Streams. Если MongoDB уже установлена,
   можно указать её URI в `.env` (replica set обязателен для заданий 4–5).

## Задания 1–4

```bash
npm run connect       # задание 1: подключение, информация о сервере, heartbeat
npm run crud          # задание 2: CRUD в коллекции students
npm run advanced      # задание 3: курсоры, агрегации, индексы, текстовый поиск
npm run transactions  # задание 4: транзакции, Change Streams, read preference
```

Объём данных для задания 3 можно изменить: `BIG_COUNT=50000 npm run advanced`.

## Задание 5 — микросервис на Koa.js

```bash
npm run seed    # демонстрационные данные (группы и 1000 студентов)
npm start       # HTTP на http://localhost:3000, WebSocket на 3001
```

API:
- `GET /api/students` — список с пагинацией, сортировкой и фильтрами
- `GET /api/students/:id` — один студент
- `POST /api/students` — создание
- `PUT /api/students/:id` — обновление
- `DELETE /api/students/:id` — удаление
- `GET /api/students/stats` — агрегация
- `GET /api/students/search?q=...` — текстовый поиск
- `POST /api/students/batch` — массовая вставка в транзакции
- `GET /api/metrics`, `GET /api/cache/stats`

WebSocket-клиент для демонстрации уведомлений: `node scripts/ws-client.js`.

## Структура

```
lib/db.js               общие настройки подключения
mongodb-connect.js      задание 1
mongodb-crud.js         задание 2
mongodb-advanced.js     задание 3
mongodb-transactions.js задание 4
scripts/mongo-server.js локальный MongoDB (replica set rs0)
scripts/ws-client.js    WebSocket-клиент
service/                задание 5 (config, models, dao, services, controllers,
                        middleware, streams, routes)
```
