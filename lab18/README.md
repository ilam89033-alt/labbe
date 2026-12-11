# Лабораторная работа №18 — модуль OS

Скрипты на Node.js, демонстрирующие методы модуля `os`.

## Запуск

```bash
node lab18/os-info.js
node lab18/os-resources.js
node lab18/os-network.js
node lab18/os-monitor.js
```

или через npm:

```bash
npm run lab18:task1
npm run lab18:task2
npm run lab18:task3
npm run lab18:task4
```

## Задания

- `os-info.js` (задание 1) — платформа, тип ОС, архитектура, версия, хост, uptime и условный вывод по платформе.
- `os-resources.js` (задание 2) — ядра и модель CPU, средняя частота, память в ГБ и процентах, loadavg с пометкой для Windows, предупреждение при свободной памяти < 20%.
- `os-network.js` (задание 3) — сетевые интерфейсы с IPv4/IPv6 и маскированными MAC, основной интерфейс, данные пользователя (UID/GID/дом/оболочка) и проверка root.
- `os-monitor.js` (задание 4) — слепок системы, расчёт загрузки CPU за интервал по `os.cpus().times`, обновление каждые 2 секунды с перерисовкой через `\r`, пороги 50/80% CPU и 10% свободной RAM, запись аномалий в `monitor.log`.

Опции монитора:

```bash
node lab18/os-monitor.js --once
node lab18/os-monitor.js --iterations 3 --interval 500 --explain
node lab18/os-monitor.js --cpu-warn 50 --cpu-crit 80 --ram-min 10
```

Формат `monitor.log`:

```
[YYYY-MM-DD HH:MM:SS] [ББМО-01-23] Предупреждение: ...
```
