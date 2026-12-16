// Ограничение частоты запросов: не более N запросов в минуту на IP.
const config = require('../config');

const buckets = new Map();

module.exports = (max = config.rateLimitMax, windowMs = 60 * 1000) => async (ctx, next) => {
    const ip = ctx.ip;
    const now = Date.now();
    const timestamps = (buckets.get(ip) || []).filter((t) => now - t < windowMs);

    if (timestamps.length >= max) {
        const retryAfter = Math.ceil((windowMs - (now - timestamps[0])) / 1000);
        ctx.status = 429;
        ctx.set('Retry-After', String(retryAfter));
        ctx.body = { error: 'Too many requests', status: 429 };
        return;
    }

    timestamps.push(now);
    buckets.set(ip, timestamps);
    await next();
};
