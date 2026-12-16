// Системные маршруты: метрики и статистика кэша.
const Router = require('@koa/router');
const metrics = require('../metrics');
const cache = require('../cache');

const router = new Router();

router.get('/api/metrics', (ctx) => {
    ctx.body = metrics.snapshot();
});

router.get('/api/cache/stats', (ctx) => {
    ctx.body = cache.stats();
});

module.exports = router;
