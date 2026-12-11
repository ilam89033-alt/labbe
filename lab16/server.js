// Лабораторная работа № 16: сервер на Express.js.
// Запуск: node lab16/server.js (или npm run lab16).

const fs = require('fs');
const express = require('express');
const compression = require('compression');
const swaggerUi = require('swagger-ui-express');

const { PORT, GROUP, RATE_LIMIT, LOG_DIR } = require('./config');
const { logger } = require('./middleware/logger');
const { rateLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { authenticate, requireAdmin } = require('./middleware/auth');

const pagesRouter = require('./routes/pages');
const testingRouter = require('./routes/testing');
const authRouter = require('./routes/auth');
const adminRouter = require('./routes/admin');
const booksRouter = require('./routes/books');
const openapiSpec = require('./docs/openapi');

fs.mkdirSync(LOG_DIR, { recursive: true });

const app = express();
app.disable('x-powered-by');

// Задание 3: сжатие ответов (gzip/deflate по заголовку Accept-Encoding).
app.use(compression());

// Задание 3: логирование запросов.
app.use(logger);

// Задание 3: ограничение скорости (100 запросов в минуту с одного IP).
app.use(rateLimiter(RATE_LIMIT));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// Задание 1: HTML-страницы.
app.use('/', pagesRouter);

// Задание 3: маршруты для проверки обработчика ошибок (/error, /async-error).
app.use('/', testingRouter);

// Задание 5: регистрация и вход.
app.use('/auth', authRouter);

// Задание 5: Swagger-документация.
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, {
    customSiteTitle: 'ЛР16 — Библиотека API'
}));

// Задание 5: административные маршруты.
app.use('/api/admin', authenticate, requireAdmin, adminRouter);

// Задания 2, 4, 5: REST API книг (все маршруты защищены JWT).
app.use('/api/books', authenticate, booksRouter);

// Обработка 404 и всех ошибок.
app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
    app.listen(PORT, () => {
        console.log('==============================================');
        console.log('Лабораторная работа №16 — Express.js');
        console.log(`Группа: ${GROUP}`);
        console.log(`Сервер запущен: http://localhost:${PORT}`);
        console.log(`Swagger-документация: http://localhost:${PORT}/api-docs`);
        console.log('==============================================');
    });
}

module.exports = app;
