// Сбор метрик по каждому HTTP-запросу.
const metrics = require('../metrics');

module.exports = async (ctx, next) => {
    const started = Date.now();
    try {
        await next();
    } finally {
        const route = ctx.routePath || ctx.path;
        metrics.recordRequest(ctx.method, route, ctx.status, Date.now() - started);
    }
};
