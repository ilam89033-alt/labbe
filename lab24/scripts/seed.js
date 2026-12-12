// Демонстрационные данные: 100 пользователей, администратор и модератор.
const bcrypt = require('bcryptjs');
const dbModule = require('../src/db');

(async () => {
    const db = await dbModule.connect();
    const users = db.collection('users');
    await users.drop().catch(() => {});

    const first = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Ольга', 'Сергей', 'Елена', 'Дмитрий', 'Ксения'];
    const last = ['Иванов', 'Петров', 'Сидоров', 'Смирнова', 'Кузнецов', 'Попова', 'Волков', 'Соколова', 'Морозов', 'Лебедева'];
    const groups = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];

    const docs = [];
    for (let i = 0; i < 100; i += 1) {
        docs.push({
            name: `${first[i % 10]} ${last[(i * 3) % 10]}`,
            email: `seed${i}@example.com`,
            group_name: groups[i % 3],
            age: 17 + (i % 12),
            course: (i % 4) + 1,
            role: 'user',
            password_hash: null,
            created_at: new Date(),
            updated_at: new Date(),
            deleted_at: null
        });
    }

    const adminHash = await bcrypt.hash('admin12345', 10);
    docs.push({
        name: 'Администратор', email: 'admin@example.com', group_name: 'ББМО-01-23',
        age: 30, course: 4, role: 'admin', password_hash: adminHash,
        created_at: new Date(), updated_at: new Date(), deleted_at: null
    });
    const modHash = await bcrypt.hash('moder12345', 10);
    docs.push({
        name: 'Модератор', email: 'moderator@example.com', group_name: 'ББМО-01-23',
        age: 25, course: 3, role: 'moderator', password_hash: modHash,
        created_at: new Date(), updated_at: new Date(), deleted_at: null
    });

    await users.insertMany(docs);

    // Индексы (в т.ч. текстовый для поиска) создаются после вставки данных.
    await users.createIndexes([
        { key: { email: 1 }, unique: true, name: 'email_1' },
        { key: { group_name: 1 }, name: 'group_name_1' },
        { key: { course: 1 }, name: 'course_1' },
        { key: { created_at: -1 }, name: 'created_at_-1' },
        { key: { deleted_at: 1 }, name: 'deleted_at_1' },
        { key: { name: 'text', email: 'text' }, name: 'name_email_text', weights: { name: 5, email: 1 } }
    ]);

    console.log(`Пользователей: ${docs.length} (admin@example.com / admin12345, moderator@example.com / moder12345)`);
    console.log('Индексы созданы (email_1 unique, name_email_text)');
    await dbModule.close();
})().catch((err) => {
    console.error('✗', err.message);
    process.exit(1);
});
