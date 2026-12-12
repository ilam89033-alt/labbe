// Кэширование GET-ответов (TTL 60 секунд) с инвалидацией при изменении данных.
const cache = require('../cache');

module.exports = async (ctx, next) => {
    const cacheable = ctx.method === 'GET' &&
        !ctx.path.startsWith('/api/metrics') &&
        !ctx.path.startsWith('/api/cache');

    if (!cacheable) {
        await next();
        return;
    }

    const key = ctx.url;
    const hit = cache.get(key);
    if (hit !== null) {
        ctx.body = hit;
        ctx.set('X-Cache', 'HIT');
        cache.markHit();
        return;
    }

    cache.markMiss();
    ctx.set('X-Cache', 'MISS');
    await next();
    if (ctx.status === 200) {
        cache.set(key, ctx.body);
    }
};
