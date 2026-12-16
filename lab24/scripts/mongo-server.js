// Локальный MongoDB для демонстраций (реальный mongod через mongodb-memory-server).
const path = require('path');
const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
    const dbPath = path.join(__dirname, '..', '.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });

    const server = await MongoMemoryServer.create({
        instance: { port: 27017, dbName: 'bbmo_01_23', dbPath }
    });
    console.log('MongoDB запущена:', server.getUri());

    const stop = async () => {
        await server.stop();
        process.exit(0);
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    setInterval(() => {}, 1 << 30);
})().catch((err) => {
    console.error('✗ Не удалось запустить MongoDB:', err.message);
    process.exit(1);
});
