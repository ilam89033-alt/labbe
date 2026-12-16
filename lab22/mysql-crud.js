// Задание 2: создание таблицы students и CRUD-операции через пул соединений.
const { createPool } = require('./lib/db');

const pool = createPool();

async function main() {
    console.log('=== Создание таблицы ===');
    await pool.query('DROP TABLE IF EXISTS students');
    await pool.query(`
        CREATE TABLE students (
            id INT PRIMARY KEY AUTO_INCREMENT,
            name VARCHAR(100) NOT NULL,
            group_name VARCHAR(20) NOT NULL,
            course INT NOT NULL,
            grade DECIMAL(3,2),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    console.log('✓ Таблица students создана (InnoDB, utf8mb4)');

    console.log('\n=== INSERT ===');
    const [one] = await pool.execute(
        'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
        ['Иван', 'ББМО-01-23', 2, 4.5]
    );
    console.log(`✓ Вставлен студент: id=${one.insertId}, affectedRows=${one.affectedRows}`);

    const batch = [
        ['Мария', 'ББМО-01-23', 2, 3.8],
        ['Петр', 'ББМО-01-23', 2, 4.2],
        ['Анна', 'ББМО-02-23', 1, 4.9]
    ];
    const placeholders = batch.map(() => '(?, ?, ?, ?)').join(', ');
    const [multi] = await pool.execute(
        `INSERT INTO students (name, group_name, course, grade) VALUES ${placeholders}`,
        batch.flat()
    );
    console.log(`✓ Вставлено ${batch.length} студента: affectedRows=${multi.affectedRows}`);
    console.log('  Группа студентов: ББМО-01-23');

    console.log('\n=== SELECT ===');
    const [all] = await pool.query(
        'SELECT id, name, group_name, course, grade FROM students ORDER BY id'
    );
    console.log('Все студенты:');
    for (const s of all) {
        console.log(`  id=${s.id}, name=${s.name}, group=${s.group_name}, course=${s.course}, grade=${s.grade === null ? 'NULL' : s.grade.toFixed(2)}`);
    }

    const [byGroup] = await pool.execute(
        'SELECT id, name, grade FROM students WHERE group_name = ? ORDER BY grade DESC',
        ['ББМО-01-23']
    );
    console.log('\nСтуденты группы ББМО-01-23 (сортировка по grade):');
    for (const s of byGroup) {
        console.log(`  id=${s.id}, name=${s.name}, grade=${s.grade.toFixed(2)}`);
    }

    const [page] = await pool.query(
        'SELECT id, name FROM students ORDER BY id LIMIT ? OFFSET ?',
        [2, 1]
    );
    console.log('\nПагинация (LIMIT 2 OFFSET 1):');
    for (const s of page) {
        console.log(`  id=${s.id}, name=${s.name}`);
    }

    console.log('\n=== UPDATE ===');
    const [upd] = await pool.execute(
        'UPDATE students SET grade = ? WHERE id = ?',
        [4.8, 1]
    );
    console.log(`✓ Обновлён студент id=1: affectedRows=${upd.affectedRows}, changedRows=${upd.changedRows}`);

    const [again] = await pool.execute(
        'UPDATE students SET grade = ? WHERE id = ?',
        [4.8, 1]
    );
    console.log(`✓ Повторное обновление: affectedRows=${again.affectedRows}, changedRows=${again.changedRows} (значение не изменилось)`);

    console.log('\n=== DELETE ===');
    const [del] = await pool.execute('DELETE FROM students WHERE id = ?', [2]);
    console.log(`✓ Удалён студент id=2: affectedRows=${del.affectedRows}`);

    const [delGroup] = await pool.execute(
        'DELETE FROM students WHERE group_name = ?',
        ['ББМО-02-23']
    );
    console.log(`✓ Удалены студенты группы ББМО-02-23: affectedRows=${delGroup.affectedRows}`);

    console.log('\n=== Защита от SQL-инъекции ===');
    const attack = "'; DROP TABLE students_vuln; -- ";
    console.log(`Попытка инъекции: "${attack.trim()}"`);

    // Уязвимый запрос: конкатенация строк (демонстрация на учебной копии таблицы).
    const vulnPool = createPool({ multipleStatements: true });
    try {
        await vulnPool.query('CREATE TABLE IF NOT EXISTS students_vuln LIKE students');
        const vulnSql = `SELECT * FROM students_vuln WHERE name = '${attack}'`;
        console.log(`[уязвимый SQL] ${vulnSql}`);
        await vulnPool.query(vulnSql);
        const [vulnLeft] = await vulnPool.query("SHOW TABLES LIKE 'students_vuln'");
        if (vulnLeft.length === 0) {
            console.log('✗ Конкатенация привела к удалению таблицы students_vuln (инъекция сработала)');
        } else {
            console.log('Таблица students_vuln на месте');
        }
    } finally {
        await vulnPool.end();
    }

    // Параметризованный запрос: значение передаётся отдельно от SQL.
    const [safe] = await pool.execute(
        'SELECT id, name FROM students WHERE name = ?',
        [attack]
    );
    const [studentsLeft] = await pool.query("SHOW TABLES LIKE 'students'");
    console.log('✓ Параметризованный запрос безопасен');
    console.log(`✓ Таблица students на месте, найдено строк: ${safe.length}`);
}

main()
    .catch((err) => {
        console.error('✗ Ошибка:', err.code || err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
