// Централизованная обработка ошибок и 404.

const { HttpError } = require('../errors');

// Если маршрут не найден.
function notFoundHandler(req, res, next) {
    next(new HttpError(404, `Маршрут не найден: ${req.method} ${req.originalUrl}`));
}

// Единый обработчик ошибок: всегда возвращает JSON {error, status}.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
    let status = err.status || err.statusCode || 500;
    let message = err.message || 'Внутренняя ошибка сервера';
    let details = err.details;

    // Ошибка разбора JSON в express.json().
    if (err.type === 'entity.parse.failed') {
        status = 400;
        message = 'Некорректный JSON в теле запроса';
    }

    // Ошибки multer (загрузка файла).
    if (err.code === 'LIMIT_FILE_SIZE') {
        status = 400;
        message = 'Файл слишком большой (максимум 1 МБ)';
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        status = 400;
        message = 'Неожиданное поле файла. Используйте поле "file"';
    }

    if (status >= 500) {
        console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.stack || err);
    }

    const payload = { error: message, status };
    if (details && details.length) payload.details = details;

    res.status(status).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
