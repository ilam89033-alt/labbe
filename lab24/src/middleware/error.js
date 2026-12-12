// Централизованная обработка ошибок.
const { AppError } = require('../errors');

module.exports = async (ctx, next) => {
    try {
        await next();
    } catch (err) {
        let status = err.status || 500;
        let body = { error: err.message || 'Internal server error' };

        // Дубликат уникального ключа MongoDB.
        if (err.code === 11000) {
            status = 409;
            body = { error: 'Email already exists', status };
        } else if (err.name === 'JsonWebTokenError') {
            status = 401;
            body = { error: 'Invalid token', status };
        } else if (err.name === 'TokenExpiredError') {
            status = 401;
            body = { error: 'Token expired, refresh required', status };
        } else if (err instanceof AppError) {
            status = err.status;
            body = { error: err.message };
            if (err.details) body.details = err.details;
            body.status = status;
        } else if (err.name === 'BSONError') {
            status = 400;
            body = { error: 'Invalid id format', status };
        }

        ctx.status = status;
        ctx.body = body;
        console.error(`[ERROR] ${ctx.method} ${ctx.url} -> ${status} (${err.name}: ${err.message})`);
    }
};
