# Лабораторная работа №19 — модуль Events

Скрипты на Node.js, демонстрирующие работу модуля `events`.

## Запуск

```bash
node lab19/events-basic.js
node lab19/events-once.js
node lab19/events-class.js
node lab19/events-advanced.js
node lab19/event-bus.js
```

или через npm:

```bash
npm run lab19:basic
npm run lab19:once
npm run lab19:class
npm run lab19:advanced
npm run lab19:bus
```

## Задания

- `events-basic.js` (задание 1) — EventEmitter, подписка на `greet`/`info`/`bye`, возвращаемое значение `emit()`.
- `events-once.js` (задание 2) — разница `on` и `once`, `listenerCount`, `listeners`, `removeListener`, `removeAllListeners`, порядок вызова слушателей.
- `events-class.js` (задание 3) — класс `DatabaseConnection extends EventEmitter` с методами `connect`, `query`, `close`, `error` и обработкой специального события `error`.
- `events-advanced.js` (задание 4) — встроенные события `newListener`/`removeListener`, система плагинов `PluginManager`, демонстрация утечки памяти и асинхронные слушатели.
- `event-bus.js` (задание 5) — `EventBus` с приоритетами слушателей, wildcard-подписками `onAny`, once-кэшем, метриками, обработкой ошибок и интеграцией с `os` и `http` (`GET /metrics`).

## EventBus

Порт HTTP-сервера можно изменить:

```bash
node lab19/event-bus.js --port 3000
```

Метрики доступны по адресу `http://localhost:3000/metrics` во время работы демонстрации.
