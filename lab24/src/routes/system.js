// Системные маршруты: health, readiness, метрики.
const Router = require('@koa/router');
const metrics = require('../metrics');
const { getDb } = require('../db');

const router = new Router();

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Проверка работоспособности
 *     tags: [System]
 *     responses:
 *       200: { description: OK }
 */
router.get('/health', async (ctx) => {
    let dbStatus = 'disconnected';
    try {
        await getDb().command({ ping: 1 });
        dbStatus = 'connected';
    } catch (err) {
        dbStatus = 'disconnected';
    }
    ctx.body = { status: 'ok', uptime: Math.round(process.uptime()), db: dbStatus };
});

/**
 * @openapi
 * /ready:
 *   get:
 *     summary: Готовность принимать трафик
 *     tags: [System]
 *     responses:
 *       200: { description: Ready }
 *       503: { description: Not ready }
 */
router.get('/ready', async (ctx) => {
    try {
        await getDb().command({ ping: 1 });
        ctx.body = { status: 'ready' };
    } catch (err) {
        ctx.status = 503;
        ctx.body = { status: 'not ready', error: 'database unavailable' };
    }
});

/**
 * @openapi
 * /metrics:
 *   get:
 *     summary: Метрики в формате Prometheus
 *     tags: [System]
 *     responses:
 *       200: { description: OK }
 */
router.get('/metrics', (ctx) => {
    ctx.type = 'text/plain; version=0.0.4';
    ctx.body = metrics.prometheus();
});

module.exports = router;
