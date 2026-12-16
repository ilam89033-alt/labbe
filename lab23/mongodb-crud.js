// Задание 2: CRUD-операции в MongoDB (коллекция students).
const { MongoClient, ObjectId } = require('mongodb');
const { config, clientOptions } = require('./lib/db');

const fmt = (doc) => JSON.stringify(doc, (key, value) => (value instanceof ObjectId ? `ObjectId("${value}")` : value));

async function main() {
    const client = new MongoClient(config.uri, clientOptions);
    await client.connect();
    const db = client.db(config.dbName);
    const students = db.collection('students');

    try {
        await students.drop().catch(() => {});
        await students.createIndex({ group_name: 1 });
        console.log(`=== Коллекция students (группа ББМО-01-23) ===`);
        console.log(`(коллекция создана, индекс по group_name)`);

        console.log('\n--- INSERT ---');
        const one = await students.insertOne({
            name: 'Иван',
            group_name: 'ББМО-01-23',
            course: 2,
            grade: 4.5,
            created_at: new Date()
        });
        console.log(`✓ Вставлен: insertedId=${one.insertedId}`);

        const many = await students.insertMany([
            { name: 'Мария', group_name: 'ББМО-01-23', course: 1, grade: 3.8, created_at: new Date() },
            { name: 'Петр', group_name: 'ББМО-01-23', course: 2, grade: 4.2, created_at: new Date() },
            { name: 'Анна', group_name: 'ББМО-01-23', course: 3, grade: 2.7, created_at: new Date() },
            { name: 'Олег', group_name: 'ББМО-01-23', course: 1, grade: 2.4, created_at: new Date() },
            { name: 'Ольга', group_name: 'ББМО-01-23', course: 3, grade: 5.0, created_at: new Date() }
        ]);
        console.log(`✓ Вставлено ${Object.keys(many.insertedIds).length} документа: insertedIds={${Object.entries(many.insertedIds).map(([k, v]) => `${k}: ObjectId("${v}")`).join(', ')}}`);

        console.log('\n--- SELECT ---');
        const all = await students.find({}).toArray();
        console.log(`Все документы (${all.length}):`);
        for (const s of all) console.log(`  { _id: ${s._id}, name: "${s.name}", group: "${s.group_name}", grade: ${s.grade} }`);

        const byGroup = await students.find({ group_name: 'ББМО-01-23' }).toArray();
        console.log(`\nС фильтром по группе (${byGroup.length}):`);
        for (const s of byGroup) console.log(`  { name: "${s.name}", group: "${s.group_name}", grade: ${s.grade} }`);

        const sorted = await students.find({}).sort({ grade: -1 }).toArray();
        console.log('\nС сортировкой по grade (убывание):');
        for (const s of sorted) console.log(`  ${s.name}: ${s.grade}`);

        const page = await students.find({}).sort({ _id: 1 }).limit(2).skip(2).toArray();
        console.log('\nПагинация limit(2).skip(2):');
        for (const s of page) console.log(`  { name: "${s.name}", grade: ${s.grade} }`);

        const single = await students.findOne({ _id: one.insertedId });
        console.log(`\nfindOne по _id: ${fmt({ name: single.name, grade: single.grade })}`);

        console.log('\n--- UPDATE ---');
        const updOne = await students.updateOne({ name: 'Иван' }, { $set: { grade: 4.9 } });
        console.log(`✓ updateOne: matchedCount=${updOne.matchedCount}, modifiedCount=${updOne.modifiedCount}`);

        const updMany = await students.updateMany({ group_name: 'ББМО-01-23' }, { $inc: { course: 1 } });
        console.log(`✓ updateMany (group=ББМО-01-23, $inc: course+1): matchedCount=${updMany.matchedCount}, modifiedCount=${updMany.modifiedCount}`);

        const pushed = await students.updateOne({ name: 'Иван' }, { $push: { tags: 'отличник' } });
        console.log(`✓ $push: matchedCount=${pushed.matchedCount}, modifiedCount=${pushed.modifiedCount}`);
        const unset = await students.updateOne({ name: 'Иван' }, { $unset: { tags: '' } });
        console.log(`✓ $unset: matchedCount=${unset.matchedCount}, modifiedCount=${unset.modifiedCount}`);

        console.log('\n--- DELETE ---');
        const delOne = await students.deleteOne({ name: 'Анна' });
        console.log(`✓ deleteOne: deletedCount=${delOne.deletedCount}`);
        const delMany = await students.deleteMany({ grade: { $lt: 3 } });
        console.log(`✓ deleteMany (grade < 3): deletedCount=${delMany.deletedCount}`);

        console.log('\n--- Проекции ---');
        const full = await students.findOne({ name: 'Иван' });
        const projected = await students.findOne({ name: 'Иван' }, { projection: { name: 1, grade: 1, _id: 0 } });
        console.log(`Полный документ:   ${fmt(full)}`);
        console.log(`С проекцией:       ${fmt(projected)}`);
        console.log('Проекция уменьшает сетевой трафик: передаются только нужные поля.');
    } finally {
        await client.close();
    }
}

main().catch((err) => {
    console.error('✗ Ошибка:', err.code || err.message);
    process.exitCode = 1;
});
