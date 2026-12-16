// Централизованная обработка ошибок: маппинг ошибок MongoDB в HTTP-статусы.
const STATUS_BY_CODE = {
    11000: 409, // дубликат уникального ключа
    121: 400, // ошибка валидатора коллекции
    ECONNREFUSED: 503,
    MongoNetworkError: 503,
    MongoServerSelectionError: 503,
    MongoTimeoutError: 503
};

module.exports = async (ctx, next) => {
    try {
        await next();
    } catch (err) {
        const status = err.status || STATUS_BY_CODE[err.code] || STATUS_BY_CODE[err.name] || 500;
        ctx.status = status;
        ctx.body = {
            error: {
                status,
                code: String(err.code || err.name || 'INTERNAL_ERROR'),
                message: err.message
            }
        };
        console.error(`[ERROR] ${ctx.method} ${ctx.url} -> ${status} (${err.name || 'Error'}: ${err.message})`);
    }
};
