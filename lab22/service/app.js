// Микросервис на Koa.js: REST API студентов и групп.
const Koa = require('koa');
const bodyParser = require('koa-bodyparser');

const config = require('./config');
const pool = require('./config/db');
const dbMiddleware = require('./middleware/db');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./middleware/logger');
const cacheMiddleware = require('./middleware/cache');
const studentsRouter = require('./routes/students');
const groupsRouter = require('./routes/groups');
const systemRouter = require('./routes/system');
const { up: migrateUp } = require('./migrations/run');

(async () => {
    console.log('[INFO] Пул MySQL создан (лимит: 10)');

    const migration = await migrateUp({ silent: true });
    console.log(migration.appliedNow
        ? `[INFO] Миграции применены: ${migration.appliedNow}`
        : `[INFO] Миграции: актуальны (всего ${migration.total})`);

    const [[{ n: groupCount }]] = await pool.query('SELECT COUNT(*) AS n FROM `groups`');
    console.log(`[INFO] Групп в БД: ${groupCount}`);

    const app = new Koa();
    app.use(errorHandler);
    app.use(logger);
    app.use(dbMiddleware);
    app.use(bodyParser({ jsonLimit: '10kb' }));
    app.use(cacheMiddleware);
    app.use(studentsRouter.routes()).use(studentsRouter.allowedMethods());
    app.use(groupsRouter.routes()).use(groupsRouter.allowedMethods());
    app.use(systemRouter.routes()).use(systemRouter.allowedMethods());

    app.listen(config.port, () => {
        console.log(`[INFO] Koa-сервер запущен на порту ${config.port}`);
    });
})().catch((err) => {
    console.error('[FATAL]', err.message);
    process.exit(1);
});
