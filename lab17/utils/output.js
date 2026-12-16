// Форматированный вывод: цвета и разделение потоков.
// Цвета отключаются автоматически, если вывод перенаправлен в файл (process.stdout.isTTY).

const chalk = require('chalk');

const colorsEnabled = Boolean(process.stdout.isTTY);
const plain = {
    blue: (text) => text,
    green: (text) => text,
    yellow: (text) => text,
    red: (text) => text,
    dim: (text) => text
};
const c = colorsEnabled ? chalk : plain;

// Данные программы -> stdout.
function out(message = '') {
    process.stdout.write(String(message) + '\n');
}

// Логи -> stderr.
function info(message) {
    process.stderr.write(c.blue(String(message)) + '\n');
}

function success(message) {
    process.stderr.write(c.green(String(message)) + '\n');
}

function warn(message) {
    process.stderr.write(c.yellow(`⚠ ${message}`) + '\n');
}

function error(message) {
    process.stderr.write(c.red(`Ошибка: ${message}`) + '\n');
}

module.exports = { out, info, success, warn, error, c, colorsEnabled };
