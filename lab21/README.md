# Лабораторная работа №21 — потоки в Node.js

Пять скриптов по заданиям: Readable, Writable с backpressure, pipe() vs pipeline(),
Transform и Object Mode, полноценный конвейер обработки данных.

## Запуск

```bash
node lab21/stream-readable.js   # задание 1
node lab21/stream-writable.js   # задание 2
node lab21/stream-pipe.js       # задание 3
node lab21/stream-transform.js  # задание 4
node lab21/stream-pipeline.js   # задание 5
```

или через npm: `npm run lab21:task1` … `npm run lab21:task5`.

## Задания

- `stream-readable.js` (задание 1) — класс `Readable`, метод `_read()`, генерация
  чанков с информацией о группе и студенте, события `data`, `end`, `error`.
- `stream-writable.js` (задание 2) — класс `Writable` с `highWaterMark: 16`,
  `_write()` с задержкой, проверка возвращаемого значения `write()`, обработка
  `drain`, `finish`, `error`.
- `stream-pipe.js` (задание 3) — `pipe()` против `pipeline()`: что происходит с
  целевым потоком при ошибке, автозакрытие ресурсов, цепочка Transform-потоков.
- `stream-transform.js` (задание 4) — `UpperCaseTransform`, `JsonParserTransform`,
  `FilterTransform`, Object Mode и асинхронные итераторы (`for await`).
- `stream-pipeline.js` (задание 5) — конвейер из 10000 студентов: валидация,
  обогащение, фильтрация, форматирование в CSV, запись в файл с backpressure,
  прогресс-бар, счётчики, отмена по таймауту через `AbortController`,
  сравнение с async iterator, логирование ошибок в `errors.log`.

## Служебные файлы

`input.txt`, `output-*.txt`, `students.csv`, `students-timeout.csv`, `errors.log`
генерируются при запуске и добавлены в `.gitignore`.
