// Демонстрационные данные: группы и студенты.
const pool = require('./config/db');

(async () => {
    const groups = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];
    for (const name of groups) {
        await pool.query('INSERT IGNORE INTO `groups` (name) VALUES (?)', [name]);
    }

    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM students');
    if (n < 100) {
        const firstNames = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Ольга', 'Сергей', 'Елена', 'Дмитрий', 'Ксения'];
        const lastNames = ['Иванов', 'Петров', 'Сидоров', 'Смирнова', 'Кузнецов', 'Попова', 'Волков', 'Соколова', 'Морозов', 'Лебедева'];
        const values = [];
        for (let i = 0; i < 100 - n; i += 1) {
            const name = `${firstNames[i % 10]} ${lastNames[(i * 3) % 10]}`;
            const group = groups[i % 3];
            const course = (i % 4) + 1;
            const grade = Number((2.5 + ((i * 7) % 26) / 10).toFixed(1));
            values.push([name, group, course, grade]);
        }
        await pool.query('INSERT INTO students (name, group_name, course, grade) VALUES ?', [values]);
    }

    const [[students]] = await pool.query('SELECT COUNT(*) AS n FROM students');
    const [[groupCount]] = await pool.query('SELECT COUNT(*) AS n FROM `groups`');
    console.log(`Групп: ${groupCount.n}, студентов: ${students.n}`);
    await pool.end();
})();
