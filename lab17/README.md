# Лабораторная работа №17 — CLI-приложение

CLI на Node.js: базовые команды, опции commander, интерактивный режим inquirer,
форматированный вывод и упаковка в автономный бинарник.

## Запуск

```bash
npm install
npm run lab17 -- --help
# или напрямую
node lab17/bin/my-cli.js --help
```

Локальная установка команды `my-cli`:

```bash
npm link
my-cli --help
```

## Команды

- `my-cli` / `my-cli --help` — справка
- `my-cli greet <имя>` — приветствие
- `my-cli info` — данные о группе
- `my-cli generate -t <html|pdf|json|csv> [-o path] [-f] [--dry-run]` — генерация отчёта
- `my-cli convert <input> [-t json|csv|txt] [-o path] [-f]` — конвертация файла
- `my-cli init [--name] [--type] [--typescript] [--eslint] [--prettier] [--jest] [--git] [--no-interactive]` — инициализация проекта
- `my-cli process --files <files...> [--delay ms]` — обработка файлов (JSON в stdout, логи в stderr)
- `my-cli build [--config config.json] [--dry-run]` — сборка проекта
- `my-cli test` — запуск тестов
- `my-cli deploy [--env production] [--force]` — развёртывание
- `my-cli crash` — скрытая команда для проверки обработчика неотловленных ошибок

## Тесты

```bash
npm run lab17:test
```

## Сборка автономного бинарника

```bash
npm run lab17:bundle
node --experimental-sea-config lab17/sea-config.json
# копирование node.exe и внедрение blob через postject описано в README задания
```

## Архитектура

```
lab17/
├── bin/my-cli.js        точка входа (shebang, обработчики ошибок)
├── commands/            подкоманды (тонкие обёртки над services)
├── services/            бизнес-логика, изолированная от ввода-вывода
├── utils/               вывод, ошибки
└── tests/               юнит- и интеграционные тесты
```
