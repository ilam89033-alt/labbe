// Демонстрационные данные: группы и 1000 студентов.
const dbModule = require('./config/db');

(async () => {
    const db = await dbModule.connect();
    const groups = db.collection('groups');
    const students = db.collection('students');

    await groups.drop().catch(() => {});
    await students.drop().catch(() => {});
    await groups.insertMany([
        { name: 'ББМО-01-23', curator: 'Иванов И.И.' },
        { name: 'ББМО-02-23', curator: 'Петрова А.С.' },
        { name: 'ББМО-03-23', curator: 'Сидоров В.П.' }
    ]);

    await students.deleteMany({});
    const first = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Ольга', 'Сергей', 'Елена', 'Дмитрий', 'Ксения'];
    const last = ['Иванов', 'Петров', 'Сидоров', 'Смирнова', 'Кузнецов', 'Попова', 'Волков', 'Соколова', 'Морозов', 'Лебедева'];
    const groupsNames = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];
    const docs = [];
    for (let i = 0; i < 1000; i += 1) {
        docs.push({
            name: `${first[i % 10]} ${last[(i * 3) % 10]}`,
            group_name: groupsNames[i % 3],
            course: (i % 4) + 1,
            grade: Number((2.5 + ((i * 7) % 26) / 10).toFixed(1)),
            email: `seed${i}@example.com`,
            created_at: new Date()
        });
    }
    await students.insertMany(docs);

    console.log('Групп: 3, студентов: 1000');
    await dbModule.close();
})().catch((err) => {
    console.error('✗', err.message);
    process.exit(1);
});
