# Лабораторная работа №22 — MySQL: подключение и работа с БД

Скрипты для задания 1–4 (mysql2 + dotenv) и микросервис на Koa.js (задание 5).

## Подготовка

1. Создать базу и пользователя (пример для MySQL/MariaDB):
   ```sql
   CREATE DATABASE bbmo_01_23 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'student'@'localhost' IDENTIFIED BY 'ваш_пароль';
   GRANT ALL PRIVILEGES ON bbmo_01_23.* TO 'student'@'localhost';
   FLUSH PRIVILEGES;
   ```
2. Скопировать `.env.example` в `.env` и указать параметры подключения.
3. Установить зависимости:
   ```bash
   npm install
   ```

## Задания 1–4

```bash
npm run connect   # задание 1: одиночное соединение и пул
npm run crud      # задание 2: таблица students и CRUD
npm run errors    # задание 3: ошибки, стриминг, транзакции
npm run dao       # задание 4: слой доступа к данным StudentDAO
```

## Задание 5 — Koa-микросервис

```bash
npm run migrate           # применить миграции
npm run migrate:rollback  # откатить последнюю миграцию
npm run seed              # демонстрационные данные
npm start                 # сервер на http://localhost:3000
```

API: `GET/POST /api/students`, `GET/PUT/DELETE /api/students/:id`,
`GET /api/students/stats`, `POST /api/students/batch`,
`GET/POST /api/groups`, `GET /api/groups/:id/students`,
`GET /api/metrics`, `GET /api/cache/stats`.

## Структура

```
lib/db.js               общие настройки подключения и разбор ошибок
mysql-connect.js        задание 1
mysql-crud.js           задание 2
mysql-errors.js         задание 3
mysql-dao.js            задание 4
service/                задание 5 (config, models, services, controllers,
                        middleware, migrations, routes)
```
