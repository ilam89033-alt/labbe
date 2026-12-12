// Задание 1: подключение к MongoDB и простой запрос.
const { MongoClient } = require('mongodb');
const { config, clientOptions, describeError, sleep } = require('./lib/db');

async function main() {
    console.log('=== Подключение к MongoDB ===');
    const client = new MongoClient(config.uri, clientOptions);

    try {
        await client.connect();
        const db = client.db(config.dbName);
        await db.command({ ping: 1 });
        console.log('✓ Подключение установлено');

        const buildInfo = await db.admin().command({ buildInfo: 1 });
        console.log(`Версия MongoDB: ${buildInfo.version}`);
        console.log(`База данных: ${config.dbName}`);
        console.log('Пользователь: (без аутентификации)');

        console.log('\n=== Информация о сервере ===');
        const { databases } = await db.admin().command({ listDatabases: 1 });
        console.log('Список БД:');
        for (const d of databases) console.log(`- ${d.name}`);

        const collections = await db.listCollections().toArray();
        console.log(`\nКоллекции в ${config.dbName}:`);
        if (collections.length === 0) console.log('(пусто – БД создана лениво)');
        else for (const c of collections) console.log(`- ${c.name}`);

        console.log('\n=== Heartbeat ===');
        let beats = 0;
        const onOk = () => {
            beats += 1;
            console.log(`[HEARTBEAT] Успешно: ${new Date().toISOString()}`);
        };
        const onFail = (event) => {
            const reason = event.failure ? event.failure.message : 'нет ответа';
            console.log(`[HEARTBEAT] Ошибка: ${reason}`);
        };
        client.on('serverHeartbeatSucceeded', onOk);
        client.on('serverHeartbeatFailed', onFail);
        await sleep(5000);
        client.off('serverHeartbeatSucceeded', onOk);
        client.off('serverHeartbeatFailed', onFail);
        console.log(`✓ Соединение стабильно (heartbeat: ${beats})`);

        console.log('\n=== Ошибка подключения (неверный URI) ===');
        const badClient = new MongoClient('mongodb://127.0.0.1:27099', { serverSelectionTimeoutMS: 3000 });
        try {
            await badClient.connect();
            console.log('✗ Неожиданно подключились');
        } catch (err) {
            const { code, hint } = describeError(err);
            console.log(`✗ [${code}] ${hint}`);
            console.log(`  ${String(err.message).split('\n')[0]}`);
        } finally {
            await badClient.close().catch(() => {});
        }
    } finally {
        await client.close();
        console.log('\nСоединение закрыто');
    }
}

main().catch((err) => {
    const { code, hint, message } = describeError(err);
    console.error(`✗ [${code}] ${hint}`);
    console.error(`  ${message}`);
    process.exitCode = 1;
});
