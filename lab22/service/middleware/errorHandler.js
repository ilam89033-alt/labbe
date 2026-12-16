// Централизованная обработка ошибок: маппинг кодов MySQL в HTTP-статусы.
const STATUS_BY_CODE = {
    ER_DUP_ENTRY: 409,
    ER_NO_REFERENCED_ROW: 400,
    ER_NO_REFERENCED_ROW_2: 400,
    ECONNREFUSED: 503,
    ECONNRESET: 503,
    ETIMEDOUT: 503,
    PROTOCOL_CONNECTION_LOST: 503
};

module.exports = async (ctx, next) => {
    try {
        await next();
    } catch (err) {
        const status = err.status || STATUS_BY_CODE[err.code] || 500;
        ctx.status = status;
        ctx.body = {
            error: {
                status,
                code: err.code || 'INTERNAL_ERROR',
                message: err.message
            }
        };
        console.error(`[ERROR] ${ctx.method} ${ctx.url} -> ${status} (${err.code || 'ERROR'}: ${err.message})`);
    }
};
