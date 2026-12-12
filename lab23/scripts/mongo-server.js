// Локальный MongoDB для демонстраций: реальный mongod с replica set rs0
// (реплика-сет нужен для транзакций и Change Streams).
const path = require('path');
const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { MongoClient } = require('mongodb');

const DIRECT_URI = 'mongodb://127.0.0.1:27017/?directConnection=true';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Инициализация replica set (если память сервера не сделала этого сама).
async function ensureReplicaSet() {
    const client = new MongoClient(DIRECT_URI);
    await client.connect();
    try {
        let initialized = false;
        try {
            await client.db('admin').command({ replSetGetStatus: 1 });
            initialized = true;
        } catch (err) {
            if (!/no replset config/i.test(err.message)) throw err;
        }
        if (!initialized) {
            await client.db('admin').command({
                replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] }
            });
        }
        for (let i = 0; i < 60; i += 1) {
            const hello = await client.db('admin').command({ hello: 1 });
            if (hello.isWritablePrimary) return 'rs0';
            await sleep(500);
        }
        throw new Error('primary не выбран');
    } finally {
        await client.close();
    }
}

(async () => {
    const dbPath = path.join(__dirname, '..', '.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });

    const server = await MongoMemoryServer.create({
        instance: {
            port: 27017,
            replSet: 'rs0',
            dbName: 'bbmo_01_23',
            dbPath
        }
    });
    const set = await ensureReplicaSet();
    console.log('MongoDB запущена:', server.getUri());
    console.log(`Replica set: ${set} (для транзакций и Change Streams)`);

    const stop = async () => {
        await server.stop();
        process.exit(0);
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    setInterval(() => {}, 1 << 30); // держим процесс живым
})().catch((err) => {
    console.error('✗ Не удалось запустить MongoDB:', err.message);
    process.exit(1);
});
