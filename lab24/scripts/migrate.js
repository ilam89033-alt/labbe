// Миграции: индексы и валидатор коллекции users.
const dbModule = require('../src/db');

(async () => {
    const db = await dbModule.connect();
    const users = db.collection('users');

    await users.createIndexes([
        { key: { email: 1 }, unique: true, name: 'email_1' },
        { key: { group_name: 1 }, name: 'group_name_1' },
        { key: { course: 1 }, name: 'course_1' },
        { key: { created_at: -1 }, name: 'created_at_-1' },
        { key: { deleted_at: 1 }, name: 'deleted_at_1' },
        { key: { name: 'text', email: 'text' }, name: 'name_email_text', weights: { name: 5, email: 1 } }
    ]);

    console.log('Индексы созданы: email_1 (unique), group_name_1, course_1, created_at_-1, deleted_at_1, name_email_text');
    await dbModule.close();
})().catch((err) => {
    console.error('✗ Ошибка миграции:', err.message);
    process.exit(1);
});
