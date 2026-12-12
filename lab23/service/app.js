// Микросервис на Koa.js: REST API студентов на MongoDB.
const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const { WebSocketServer } = require('ws');

const config = require('./config');
const dbModule = require('./config/db');
const StudentDao = require('./dao/studentDao');
const studentService = require('./services/studentService');
const { studentJsonSchema } = require('./models/student');
const errorHandler = require('./middleware/error');
const logger = require('./middleware/logger');
const dbMiddleware = require('./middleware/db');
const cacheMiddleware = require('./middleware/cache');
const studentsRouter = require('./routes/students');
const systemRouter = require('./routes/system');
const { startChangeStream } = require('./streams/changeStream');

(async () => {
    const db = await dbModule.connect();
    console.log(`[INFO] MongoDB подключена: ${config.mongo.dbName}`);

    // Валидатор коллекции на уровне MongoDB.
    const exists = await db.listCollections({ name: 'students' }).hasNext();
    if (!exists) {
        await db.createCollection('students', { validator: studentJsonSchema });
    } else {
        await db.command({ collMod: 'students', validator: studentJsonSchema, validationLevel: 'moderate' });
    }

    const students = db.collection('students');
    // Если остался старый уникальный индекс email_1 без partial-фильтра — заменяем его.
    const existingIndexes = await students.indexes();
    const oldEmailIndex = existingIndexes.find((idx) => idx.name === 'email_1');
    if (oldEmailIndex && !oldEmailIndex.partialFilterExpression) {
        await students.dropIndex('email_1');
    }
    await students.createIndexes([
        { key: { group_name: 1 } },
        { key: { group_name: 1, grade: -1 } },
        { key: { email: 1 }, unique: true, partialFilterExpression: { email: { $exists: true } } },
        { key: { name: 'text' } }
    ]);
    console.log('[INFO] Индексы созданы: group_name_1, group_name_1_grade_-1, email_1 (unique), name_text');

    const dao = new StudentDao(db, dbModule.getClient());
    studentService.init(dao);

    // WebSocket для уведомлений о изменениях.
    const wss = new WebSocketServer({ port: config.wsPort });
    const broadcast = (message) => {
        const data = JSON.stringify(message);
        for (const client of wss.clients) {
            if (client.readyState === 1) client.send(data);
        }
    };
    wss.on('connection', (ws) => {
        ws.send(JSON.stringify({ type: 'hello', message: 'WebSocket подключен' }));
    });

    const stream = startChangeStream(db, broadcast);
    console.log('[INFO] Change Stream запущен');

    const app = new Koa();
    app.use(errorHandler);
    app.use(logger);
    app.use(dbMiddleware);
    app.use(bodyParser({ jsonLimit: '100kb' }));
    app.use(cacheMiddleware);
    app.use(studentsRouter.routes()).use(studentsRouter.allowedMethods());
    app.use(systemRouter.routes()).use(systemRouter.allowedMethods());

    app.listen(config.port, () => {
        console.log(`[INFO] Koa-сервер на порту ${config.port}`);
    });
    console.log(`[INFO] WebSocket на порту ${config.wsPort}`);

    const shutdown = async () => {
        try { await stream.close(); } catch (err) { /* уже закрыт */ }
        wss.close();
        await dbModule.close();
        process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
})().catch((err) => {
    console.error('[FATAL]', err.message);
    process.exit(1);
});
