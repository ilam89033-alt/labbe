// REST API пользователей на Koa.js и MongoDB.
const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const { WebSocketServer } = require('ws');
const { koaSwagger } = require('koa2-swagger-ui');

const config = require('./config');
const dbModule = require('./db');
const xGroup = require('./middleware/xGroup');
const errorMiddleware = require('./middleware/error');
const logger = require('./middleware/logger');
const metricsMiddleware = require('./middleware/metrics');
const rateLimit = require('./middleware/rateLimit');
const dbMiddleware = require('./middleware/db');
const usersRouter = require('./routes/users');
const authRouter = require('./routes/auth');
const adminRouter = require('./routes/admin');
const systemRouter = require('./routes/system');
const { spec } = require('./docs/swagger');
const events = require('./events');

// Заголовки безопасности (аналог helmet без внешней зависимости).
async function securityHeaders(ctx, next) {
    ctx.set('X-Content-Type-Options', 'nosniff');
    ctx.set('X-Frame-Options', 'DENY');
    ctx.set('Referrer-Policy', 'no-referrer');
    ctx.set('X-XSS-Protection', '0');
    await next();
}

// CORS с белым списком источников.
async function cors(ctx, next) {
    const origin = ctx.get('Origin');
    if (origin && (config.corsOrigins.includes(origin) || config.corsOrigins.includes('*'))) {
        ctx.set('Access-Control-Allow-Origin', origin);
    }
    ctx.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    ctx.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (ctx.method === 'OPTIONS') {
        ctx.status = 204;
        return;
    }
    await next();
}

async function createApp({ uri, dbName } = {}) {
    await dbModule.connect(uri || config.mongo.uri, dbName || config.mongo.dbName);

    const app = new Koa();
    app.use(xGroup);
    app.use(metricsMiddleware);
    app.use(logger);
    app.use(errorMiddleware);
    app.use(securityHeaders);
    app.use(cors);
    app.use(rateLimit());
    app.use(dbMiddleware);
    app.use(bodyParser({ jsonLimit: '1mb' }));

    app.use(authRouter.routes()).use(authRouter.allowedMethods());
    app.use(usersRouter.routes()).use(usersRouter.allowedMethods());
    app.use(adminRouter.routes()).use(adminRouter.allowedMethods());
    app.use(systemRouter.routes()).use(systemRouter.allowedMethods());

    // Swagger UI: /api-docs
    app.use(koaSwagger({ routePrefix: '/api-docs', swaggerOptions: { spec } }));

    return app;
}

async function start() {
    const app = await createApp();

    const server = app.listen(config.port, () => {
        console.log('[INFO] MongoDB подключена');
        console.log(`[INFO] Koa-сервер на порту ${config.port}`);
        console.log(`[INFO] Группа: ${config.group}`);
        console.log(`[INFO] Swagger: http://localhost:${config.port}/api-docs`);
        console.log(`[INFO] Metrics: http://localhost:${config.port}/metrics`);
        console.log(`[INFO] Health:  http://localhost:${config.port}/health`);
        console.log(`[INFO] WebSocket: ws://localhost:${config.port}/ws`);
    });

    // WebSocket для уведомлений о изменениях пользователей.
    const wss = new WebSocketServer({ server, path: '/ws' });
    wss.on('connection', (ws) => {
        ws.send(JSON.stringify({ type: 'hello', message: 'WebSocket подключен' }));
    });
    const broadcast = (type, payload) => {
        const message = JSON.stringify({ type, data: payload, at: new Date().toISOString() });
        for (const client of wss.clients) {
            if (client.readyState === 1) client.send(message);
        }
    };
    events.on('user:created', (user) => broadcast('user.created', { _id: user._id, name: user.name, email: user.email }));
    events.on('user:updated', (user) => broadcast('user.updated', { _id: user._id, name: user.name, email: user.email }));
    events.on('user:deleted', (user) => broadcast('user.deleted', { _id: user._id }));

    console.log('[INFO] WebSocket: ws://localhost:' + config.port + '/ws');

    const shutdown = async () => {
        wss.close();
        server.close();
        await dbModule.close();
        process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

    return { app, server, wss };
}

module.exports = { createApp, start };

if (require.main === module) {
    start().catch((err) => {
        console.error('[FATAL]', err.message);
        process.exit(1);
    });
}
