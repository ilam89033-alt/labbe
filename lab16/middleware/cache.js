// Простой in-memory кэш GET-ответов с временем жизни (по умолчанию 5 минут).
// Заголовок X-Cache показывает, взят ответ из кэша (HIT) или сгенерирован (MISS).

function cache(ttlMs) {
    const store = new Map(); // key -> { status, body, type, expiresAt }

    function middleware(req, res, next) {
        if (req.method !== 'GET') return next();

        const key = req.originalUrl;
        const hit = store.get(key);

        if (hit && hit.expiresAt > Date.now()) {
            res.set('X-Cache', 'HIT');
            if (hit.type) res.set('Content-Type', hit.type);
            return res.status(hit.status).send(hit.body);
        }
        if (hit) store.delete(key);

        res.set('X-Cache', 'MISS');
        const originalJson = res.json.bind(res);

        res.json = (body) => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
                store.set(key, {
                    status: res.statusCode,
                    body: JSON.stringify(body),
                    type: 'application/json; charset=utf-8',
                    expiresAt: Date.now() + ttlMs
                });
            }
            return originalJson(body);
        };

        next();
    }

    // Полная очистка кэша (вызывается после изменения данных).
    middleware.invalidate = () => store.clear();

    return middleware;
}

module.exports = { cache };
