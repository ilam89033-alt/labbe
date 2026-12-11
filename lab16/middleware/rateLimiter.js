// Middleware ограничения скорости: не более max запросов за windowMs с одного IP.
// При превышении лимита возвращается 429 Too Many Requests.

function rateLimiter({ windowMs, max }) {
    const hits = new Map(); // ip -> { count, resetAt }

    return function rateLimiterMiddleware(req, res, next) {
        const now = Date.now();
        const key = req.ip;

        let entry = hits.get(key);
        if (!entry || now >= entry.resetAt) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        entry.count += 1;

        const remaining = Math.max(0, max - entry.count);
        res.set('X-RateLimit-Limit', String(max));
        res.set('X-RateLimit-Remaining', String(remaining));
        res.set('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

        if (entry.count > max) {
            res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
            return res.status(429).json({
                error: 'Слишком много запросов. Попробуйте позже.',
                status: 429
            });
        }

        // Периодическая очистка устаревших записей, чтобы Map не разрастался.
        if (hits.size > 1000) {
            for (const [ip, item] of hits) {
                if (now >= item.resetAt) hits.delete(ip);
            }
        }

        next();
    };
}

module.exports = { rateLimiter };
