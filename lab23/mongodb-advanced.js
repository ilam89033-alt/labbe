// Задание 3: курсоры, агрегации, большие данные, индексы и текстовый поиск.
const { MongoClient } = require('mongodb');
const { config, clientOptions, forceGc } = require('./lib/db');

// Объём демонстрационной коллекции (можно изменить через переменную окружения).
const COUNT = Number(process.env.BIG_COUNT || 200000);

const MB = (bytes) => (bytes / 1024 / 1024).toFixed(1);

async function generate(students, groups) {
    console.log('=== Генерация данных ===');
    const first = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Ольга', 'Сергей', 'Елена', 'Дмитрий', 'Ксения'];
    const last = ['Иванов', 'Петров', 'Сидоров', 'Смирнова', 'Кузнецов', 'Попова', 'Волков', 'Соколова', 'Морозов', 'Лебедева'];
    const groupsNames = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];
    const started = Date.now();
    for (let start = 0; start < COUNT; start += 5000) {
        const docs = [];
        for (let i = start; i < Math.min(start + 5000, COUNT); i += 1) {
            docs.push({
                name: `${first[i % 10]} ${last[(i * 3) % 10]}`,
                group_name: groupsNames[i % 3],
                course: (i % 4) + 1,
                grade: Number((2.5 + ((i * 7) % 26) / 10).toFixed(1)),
                email: `student${i}@example.com`,
                created_at: new Date()
            });
        }
        await students.insertMany(docs);
    }
    await groups.insertMany(groupsNames.map((name, i) => ({ name, curator: ['Иванов И.И.', 'Петрова А.С.', 'Сидоров В.П.'][i] })));
    console.log(`✓ Сгенерировано ${COUNT} документов за ${((Date.now() - started) / 1000).toFixed(1)} сек`);
}

async function cursors(students) {
    console.log('\n=== Курсоры ===');

    forceGc();
    const heapBefore = process.memoryUsage().heapUsed;
    let peak = heapBefore;
    let count = 0;
    const started = Date.now();
    const cursor = students.find({}).batchSize(1000);
    for await (const doc of cursor) {
        count += 1;
        if (count % 20000 === 0) peak = Math.max(peak, process.memoryUsage().heapUsed);
    }
    peak = Math.max(peak, process.memoryUsage().heapUsed);
    console.log('Итерация через for await:');
    console.log(`Получено ${count} документов за ${((Date.now() - started) / 1000).toFixed(1)} сек`);
    console.log(`Пик памяти: ${MB(peak - heapBefore)} МБ`);

    // cursor.next() — по одному документу.
    const one = students.find({}).batchSize(2);
    const first = await one.next();
    const second = await one.next();
    console.log(`cursor.next(): ${first.name}, ${second.name}`);
    await one.close();
    console.log('cursor.close(): курсор закрыт');

    forceGc();
    const beforeAll = process.memoryUsage().heapUsed;
    let all = await students.find({}).toArray();
    const afterAll = process.memoryUsage().heapUsed;
    console.log('\ntoArray():');
    console.log(`Загружено ${all.length} документов, память: ${MB(afterAll - beforeAll)} МБ`);
    all = null;
    forceGc();
}

async function aggregations(students, groups) {
    console.log('\n=== Агрегации ===');

    const avgByGroup = await students.aggregate([
        { $group: { _id: '$group_name', avgGrade: { $avg: '$grade' }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
    ]).toArray();
    console.log('Средний балл по группам:');
    for (const g of avgByGroup) console.log(`${g._id}: ${g.avgGrade.toFixed(2)} (${g.count} студентов)`);

    const byCourse = await students.aggregate([
        { $group: { _id: '$course', count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
    ]).toArray();
    console.log('\nКоличество по курсам:');
    for (const c of byCourse) console.log(`${c._id} курс: ${c.count}`);

    const top = await students.aggregate([
        { $sort: { grade: -1 } },
        { $limit: 10 },
        { $project: { _id: 0, name: 1, grade: 1 } }
    ]).toArray();
    console.log('\nТоп-10 студентов по оценке:');
    for (const s of top) console.log(`${s.name}: ${s.grade}`);

    const lookup = await students.aggregate([
        { $group: { _id: '$group_name', students: { $sum: 1 }, avgGrade: { $avg: '$grade' } } },
        { $lookup: { from: 'groups', localField: '_id', foreignField: 'name', as: 'group' } },
        { $unwind: '$group' },
        { $project: { _id: 0, group_name: '$_id', students: 1, avgGrade: 1, curator: '$group.curator' } },
        { $sort: { group_name: 1 } }
    ]).toArray();
    console.log('\n$lookup (JOIN с groups):');
    for (const g of lookup) {
        console.log(`{ group_name: "${g.group_name}", students: ${g.students}, avgGrade: ${g.avgGrade.toFixed(2)}, curator: "${g.curator}" }`);
    }
}

async function indexes(students) {
    console.log('\n=== Индексы ===');

    const target = { email: 'student123456@example.com' };
    const without = await students.find(target).explain('executionStats');
    const w = without.executionStats;
    console.log('explain() без индекса (поиск по email):');
    console.log(`executionTimeMillis: ${w.executionTimeMillis}`);
    console.log(`totalDocsExamined: ${w.totalDocsExamined}`);

    await students.createIndex({ group_name: 1 });
    console.log('\n✓ Создан индекс: group_name_1');
    await students.createIndex({ group_name: 1, grade: -1 });
    console.log('✓ Создан составной индекс: group_name_1_grade_-1');
    await students.createIndex({ email: 1 }, { unique: true });
    console.log('✓ Создан уникальный индекс: email_1');

    const withIndex = await students.find(target).explain('executionStats');
    const s = withIndex.executionStats;
    console.log('\nexplain() с индексом (поиск по email):');
    console.log(`executionTimeMillis: ${s.executionTimeMillis}`);
    console.log(`totalDocsExamined: ${s.totalDocsExamined}`);
    console.log(`✓ Ускорение в ${Math.max(1, Math.round(w.executionTimeMillis / Math.max(1, s.executionTimeMillis)))} раз`);
}

async function textSearch(students) {
    console.log('\n=== Текстовый поиск ===');
    await students.createIndex({ name: 'text' });
    console.log('Создан текстовый индекс: name_text');

    const found = await students.find(
        { $text: { $search: 'Иван' } },
        { projection: { name: 1, score: { $meta: 'textScore' } } }
    ).sort({ score: { $meta: 'textScore' } }).limit(5).toArray();

    const total = await students.countDocuments({ $text: { $search: 'Иван' } });
    console.log('find({ $text: { $search: "Иван" } }):');
    console.log(`Найдено: ${total} документов`);
    const best = found[0];
    console.log(`Топ-1: score=${best.score.toFixed(1)}, name="${best.name}"`);
}

async function main() {
    const client = new MongoClient(config.uri, clientOptions);
    await client.connect();
    const db = client.db(config.dbName);
    const students = db.collection('students');
    const groups = db.collection('groups');

    try {
        await students.drop().catch(() => {});
        await groups.drop().catch(() => {});

        await generate(students, groups);
        await cursors(students);
        await aggregations(students, groups);
        await indexes(students);
        await textSearch(students);
    } finally {
        await client.close();
    }
}

main().catch((err) => {
    console.error('✗ Ошибка:', err.code || err.message);
    process.exitCode = 1;
});
