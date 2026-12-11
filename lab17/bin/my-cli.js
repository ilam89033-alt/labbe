#!/usr/bin/env node
// Точка входа CLI-приложения лабораторной работы №17.

const { Command } = require('commander');
const pkg = require('../../package.json');
const { handleFatal } = require('../utils/errors');
const { error } = require('../utils/output');

// Обработка неотловленных ошибок: понятное сообщение вместо стектрейса по умолчанию.
process.on('uncaughtException', (err) => {
    handleFatal(err);
    process.exit(1);
});
process.on('unhandledRejection', (err) => {
    handleFatal(err);
    process.exit(1);
});

const program = new Command();

program
    .name('my-cli')
    .description('CLI-приложение для лабораторной работы №17')
    .version(pkg.version, '-V, --version', 'вывести версию')
    .option('-v, --verbose', 'подробный вывод');

// Паттерн "Команда": commander только маппит флаги, логика - в services.
// Статические require, чтобы команды попадали в бандл при сборке бинарника.
const commandModules = [
    require('../commands/basic'),
    require('../commands/generate'),
    require('../commands/convert'),
    require('../commands/init'),
    require('../commands/process'),
    require('../commands/build'),
    require('../commands/test'),
    require('../commands/deploy'),
    require('../commands/crash')
];

for (const command of commandModules) {
    command.register(program);
}

// Неизвестная команда: понятное сообщение и код возврата 1.
const firstArg = process.argv[2];
const knownCommands = new Set(['help', ...program.commands.map((command) => command.name())]);

if (firstArg && !firstArg.startsWith('-') && !knownCommands.has(firstArg)) {
    error(`неизвестная команда "${firstArg}"`);
    process.stderr.write('Для справки используйте: my-cli --help\n');
    process.exit(1);
}

// Вызов без аргументов: справка.
if (!firstArg) {
    program.help();
}

program.parseAsync(process.argv).catch((err) => {
    handleFatal(err);
});
