// Middleware логирования: выводит каждый запрос в консоль и пишет в файл.
// Формат: [2024-01-15 14:30:25] GET /books 200 - 15ms

const fs = require('fs');
const path = require('path');
const { LOG_DIR } = require('../config');

const REQUESTS_LOG = path.join(LOG_DIR, 'requests.log');
const OPERATIONS_LOG = path.join(LOG_DIR, 'operations.log');

// Локальное время в формате YYYY-MM-DD HH:mm:ss.
function formatDateTime(date) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function appendLine(file, line) {
    fs.appendFile(file, line + '\n', (err) => {
        if (err) console.error(`Не удалось записать лог в ${file}:`, err.message);
    });
}

function logger(req, res, next) {
    const startedAt = new Date();
    const startedHr = process.hrtime.bigint();

    res.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - startedHr) / 1e6;
        const line = `[${formatDateTime(startedAt)}] ${req.method} ${req.originalUrl} ` +
            `${res.statusCode} - ${durationMs.toFixed(0)}ms`;

        console.log(line);
        appendLine(REQUESTS_LOG, line);

        // Все изменяющие операции дополнительно фиксируются в отдельном файле.
        if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
            const user = req.user ? req.user.email : 'anonymous';
            appendLine(OPERATIONS_LOG, `${line} user=${user}`);
        }
    });

    next();
}

module.exports = { logger, formatDateTime };
