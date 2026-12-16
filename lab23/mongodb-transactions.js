// Задание 4: транзакции, replica set, Change Streams и Read Preference.
const { MongoClient } = require('mongodb');
const { config, clientOptions, sleep } = require('./lib/db');

function withTimeout(promise, ms, label) {
    return Promise.race([
        promise,
        sleep(ms).then(() => { throw new Error(`таймаут: ${label}`); })
    ]);
}

async function main() {
    const client = new MongoClient(config.uri, clientOptions);
    await client.connect();
    const db = client.db(config.dbName);
    const students = db.collection('students');
    await students.drop().catch(() => {});

    try {
        console.log('=== Реплика-сет ===');
        const status = await db.admin().command({ replSetGetStatus: 1 });
        console.log(`✓ Реплика-сет: ${status.set}`);
        const primary = status.members.find((m) => m.stateStr === 'PRIMARY');
        console.log(`✓ Primary: ${primary.name}`);
        const secondaries = status.members.filter((m) => m.stateStr === 'SECONDARY');
        console.log(secondaries.length
            ? `✓ Вторичные: ${secondaries.map((m) => m.name).join(', ')}`
            : '✓ Вторичные: нет (один узел)');

        console.log('\n=== Транзакция (успех) ===');
        const session = client.startSession();
        try {
            console.log('[SESSION] Начало');
            session.startTransaction();
            console.log('[BEGIN] Транзакция начата');
            await students.insertOne({ _id: 'tx-1', name: 'Иван', grade: 4.5 }, { session });
            console.log('[INSERT] Студент 1: Иван');
            await students.insertOne({ _id: 'tx-2', name: 'Мария', grade: 3.8 }, { session });
            console.log('[INSERT] Студент 2: Мария');
            await students.updateOne({ _id: 'tx-1' }, { $set: { grade: 4.8 } }, { session });
            console.log('[UPDATE] Студент 1: grade=4.8');
            await session.commitTransaction();
            console.log('[COMMIT] Транзакция зафиксирована');
            console.log('✓ Данные сохранены');
        } catch (err) {
            await session.abortTransaction();
            console.log(`✗ [ABORT] ${err.codeName || err.message}`);
        } finally {
            await session.endSession();
        }

        console.log('\n=== Транзакция (откат) ===');
        const session2 = client.startSession();
        try {
            session2.startTransaction();
            console.log('[BEGIN] Транзакция начата');
            await students.insertOne({ _id: 'tx-3', name: 'Петр', grade: 4.0 }, { session: session2 });
            console.log('[INSERT] Студент 3: Петр');
            await students.insertOne({ _id: 'tx-3', name: 'Петр (дубликат)', grade: 4.1 }, { session: session2 });
            console.log('[INSERT] Студент 3 (дубликат)');
            await session2.commitTransaction();
        } catch (err) {
            console.log(`[INSERT] Студент 3 (дубликат): ✗ ${err.codeName || err.code || err.message}`);
            await session2.abortTransaction();
            console.log('[ABORT] Транзакция отменена');
        } finally {
            await session2.endSession();
        }
        const petr = await students.findOne({ _id: 'tx-3' });
        const total = await students.countDocuments();
        console.log('✓ Данные не сохранены');
        console.log(`Проверка: студентов в БД = ${total} (Петр не добавлен: ${petr === null})`);

        console.log('\n=== Change Streams ===');
        const stream = students.watch([], { fullDocument: 'updateLookup' });
        let events = 0;
        const watcher = (async () => {
            for await (const change of stream) {
                events += 1;
                const doc = change.fullDocument || change.documentKey || {};
                const details = change.operationType === 'delete'
                    ? `{ _id: ${doc._id} }`
                    : `{ name: "${doc.name}"${doc.grade !== undefined ? `, grade: ${doc.grade}` : ''} }`;
                console.log(`[CHANGE] ${change.operationType}: ${details}`);
                if (events >= 4) break;
            }
        })();

        await sleep(500);
        console.log('[WATCH] Отслеживание коллекции students');
        await students.insertOne({ _id: 'cs-1', name: 'Анна', grade: 4.6 });
        await students.updateOne({ _id: 'cs-1' }, { $set: { grade: 5.0 } });
        await students.replaceOne({ _id: 'cs-1' }, { name: 'Анна', grade: 4.9 });
        await students.deleteOne({ _id: 'cs-1' });
        await withTimeout(watcher, 15000, 'change stream');
        await stream.close();
        console.log('[WATCH] Stream закрыт');

        console.log('\n=== Read Preference ===');
        for (const pref of ['primary', 'primaryPreferred', 'secondary', 'secondaryPreferred', 'nearest']) {
            const c = new MongoClient(config.uri, { ...clientOptions, readPreference: pref });
            try {
                await c.connect();
                const coll = c.db(config.dbName).collection('students');
                const started = Date.now();
                await coll.findOne({});
                console.log(`${pref}: ${Date.now() - started} мс`);
            } catch (err) {
                console.log(`${pref}: ✗ ${String(err.message).split('\n')[0]}`);
            } finally {
                await c.close();
            }
        }
    } finally {
        await client.close();
    }
}

main().catch((err) => {
    console.error('✗ Ошибка:', err.code || err.message);
    process.exitCode = 1;
});
