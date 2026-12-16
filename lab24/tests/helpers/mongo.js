// Общий запуск MongoDB в памяти для тестов.
// dbPath задаётся внутри проекта: во временном каталоге Windows mongod
// не может создать журнал (ошибка доступа).
const path = require('path');
const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');

async function startMongo(name) {
    const dbPath = path.join(__dirname, '..', '..', '.mongo-test', name);
    fs.rmSync(dbPath, { recursive: true, force: true });
    fs.mkdirSync(dbPath, { recursive: true });
    return MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
}

module.exports = { startMongo };
