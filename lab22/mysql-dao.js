// Задание 4: слой доступа к данным (DAO) для таблицы students.
const { createPool } = require('./lib/db');

const GROUP_PATTERN = /^ББМО-\d{2}-\d{2}$/;

class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ValidationError';
    }
}

// Класс инкапсулирует все SQL-запросы и использует пул соединений.
class StudentDAO {
    constructor(pool) {
        this.pool = pool;
    }

    // Валидация входных данных (без раскрытия SQL наружу).
    validate(data, { partial = false } = {}) {
        const result = {};
        const errors = [];

        if (!partial || data.name !== undefined) {
            const name = typeof data.name === 'string' ? data.name.trim() : '';
            if (name.length < 2 || name.length > 100) {
                errors.push('name: от 2 до 100 символов');
            }
            result.name = name;
        }

        if (!partial || data.group_name !== undefined) {
            const group = typeof data.group_name === 'string' ? data.group_name.trim() : '';
            if (!GROUP_PATTERN.test(group)) {
                errors.push('group_name не соответствует формату ББМО-XX-XX');
            }
            result.group_name = group;
        }

        if (!partial || data.course !== undefined) {
            const course = Number(data.course);
            if (!Number.isInteger(course) || course < 1 || course > 4) {
                errors.push('course: целое от 1 до 4');
            }
            result.course = course;
        }

        if (data.grade !== undefined) {
            if (data.grade === null) {
                result.grade = null;
            } else {
                const grade = Number(data.grade);
                if (!Number.isFinite(grade) || grade < 0 || grade > 5) {
                    errors.push('grade: от 0 до 5 или NULL');
                }
                result.grade = grade;
            }
        }

        if (errors.length) throw new ValidationError(errors.join('; '));
        return result;
    }

    async create(data) {
        const v = this.validate(data);
        const [res] = await this.pool.execute(
            'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
            [v.name, v.group_name, v.course, v.grade ?? null]
        );
        return this.findById(res.insertId);
    }

    async findById(id) {
        const [rows] = await this.pool.execute(
            'SELECT id, name, group_name, course, grade, created_at FROM students WHERE id = ?',
            [id]
        );
        return rows[0] || null;
    }

    async findAll(options = {}) {
        const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 100);
        const offset = Math.max(Number(options.offset) || 0, 0);

        const where = [];
        const params = [];
        if (options.group_name) {
            where.push('group_name = ?');
            params.push(options.group_name);
        }
        if (options.course) {
            where.push('course = ?');
            params.push(options.course);
        }
        if (options.grade_min !== undefined) {
            where.push('grade >= ?');
            params.push(options.grade_min);
        }
        if (options.grade_max !== undefined) {
            where.push('grade <= ?');
            params.push(options.grade_max);
        }
        const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

        const sortMap = {
            name: 'name ASC',
            name_desc: 'name DESC',
            grade: 'grade ASC',
            grade_desc: 'grade DESC',
            created: 'created_at DESC'
        };
        const orderSql = sortMap[options.sort] || 'id ASC';

        const [[{ total }]] = await this.pool.query(
            `SELECT COUNT(*) AS total FROM students ${whereSql}`,
            params
        );
        const [rows] = await this.pool.query(
            `SELECT id, name, group_name, course, grade FROM students ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const pages = Math.max(1, Math.ceil(total / limit));
        return { rows, total, limit, offset, page: Math.floor(offset / limit) + 1, pages };
    }

    async update(id, data) {
        const v = this.validate(data, { partial: true });
        const fields = [];
        const params = [];
        for (const [key, value] of Object.entries(v)) {
            fields.push(`${key} = ?`);
            params.push(value);
        }
        if (!fields.length) throw new ValidationError('Нет полей для обновления');
        params.push(id);

        const [res] = await this.pool.execute(
            `UPDATE students SET ${fields.join(', ')} WHERE id = ?`,
            params
        );
        if (res.affectedRows === 0) return null;
        return this.findById(id);
    }

    async delete(id) {
        const [res] = await this.pool.execute('DELETE FROM students WHERE id = ?', [id]);
        return res.affectedRows;
    }

    async search(query) {
        const text = String(query || '').trim();
        const [rows] = await this.pool.execute(
            'SELECT id, name, group_name, grade FROM students WHERE name LIKE ? ORDER BY name',
            [`%${text}%`]
        );
        return rows;
    }

    async getStats() {
        const [[summary]] = await this.pool.query(
            'SELECT COUNT(*) AS total, AVG(grade) AS avgGrade, MIN(grade) AS minGrade, MAX(grade) AS maxGrade FROM students'
        );
        const [byGroup] = await this.pool.query(
            'SELECT group_name, COUNT(*) AS count FROM students GROUP BY group_name ORDER BY group_name'
        );
        const [byCourse] = await this.pool.query(
            'SELECT course, COUNT(*) AS count FROM students GROUP BY course ORDER BY course'
        );
        return { ...summary, byGroup, byCourse };
    }
}

// ---------------------------------------------------------------------------
// Демонстрация работы StudentDAO.
// ---------------------------------------------------------------------------
const pool = createPool();

async function seedStudents(dao) {
    const firstNames = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Ольга', 'Сергей', 'Елена', 'Дмитрий', 'Ксения'];
    const lastNames = ['Иванов', 'Петров', 'Сидоров', 'Смирнова', 'Кузнецов', 'Попова', 'Волков', 'Соколова', 'Морозов', 'Лебедева'];
    const values = [];
    for (let i = 0; i < 99; i += 1) {
        const name = `${firstNames[i % 10]} ${lastNames[(i * 3) % 10]}`;
        const group = i < 39 ? 'ББМО-01-23' : i < 74 ? 'ББМО-02-23' : 'ББМО-03-23';
        const course = (i % 4) + 1;
        const grade = Number((2.5 + ((i * 7) % 26) / 10).toFixed(1));
        values.push([name, group, course, grade]);
    }
    await pool.query('INSERT INTO students (name, group_name, course, grade) VALUES ?', [values]);
}

async function main() {
    console.log('=== Структура StudentDAO ===');
    const methods = Object.getOwnPropertyNames(StudentDAO.prototype).filter((m) => m !== 'constructor');
    console.log('class StudentDAO {');
    console.log('  constructor(pool)          // пул соединений');
    for (const m of methods) {
        const isAsync = StudentDAO.prototype[m].constructor.name === 'AsyncFunction';
        console.log(`  ${isAsync ? 'async ' : ''}${m}()`);
    }
    console.log('}');

    console.log('\n=== Создание с валидацией ===');
    await pool.query('DROP TABLE IF EXISTS students');
    await pool.query(`CREATE TABLE students (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        group_name VARCHAR(20) NOT NULL,
        course INT NOT NULL,
        grade DECIMAL(3,2),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

    const dao = new StudentDAO(pool);
    const created = await dao.create({ name: 'Иван', group_name: 'ББМО-01-23', course: 2, grade: 4.5 });
    console.log(`✓ Создан: id=${created.id}, name=${created.name}`);

    try {
        await dao.create({ name: 'И', group_name: 'ББМО-01-23', course: 2, grade: 4 });
    } catch (err) {
        console.log(`✗ Ошибка: ${err.message}`);
    }
    try {
        await dao.create({ name: 'Петр', group_name: 'ББМО-1-23', course: 2, grade: 4 });
    } catch (err) {
        console.log(`✗ Ошибка: ${err.message}`);
    }

    await seedStudents(dao);
    console.log('(добавлено ещё 99 студентов для демонстрации)');

    console.log('\n=== Пагинация ===');
    const page = await dao.findAll({ limit: 5, offset: 0 });
    console.log(`findAll({ limit: 5, offset: 0 }):`);
    console.log(`Всего: ${page.total}, Страница: ${page.page}/${page.pages}`);
    for (const s of page.rows) {
        console.log(`id=${s.id}, name=${s.name}, group=${s.group_name}, grade=${Number(s.grade).toFixed(2)}`);
    }

    console.log('\n=== Фильтры ===');
    const filtered = await dao.findAll({ group_name: 'ББМО-01-23', course: 2 });
    console.log(`findAll({ group_name: 'ББМО-01-23', course: 2 }):`);
    console.log(`  Найдено: ${filtered.total} студентов`);

    const byGrade = await dao.findAll({ grade_min: 4.0, grade_max: 5.0 });
    console.log(`findAll({ grade_min: 4.0, grade_max: 5.0 }):`);
    console.log(`  Найдено: ${byGrade.total} студентов`);

    console.log('\n=== Поиск ===');
    const found = await dao.search('Иван');
    console.log(`search('Иван'):`);
    console.log(`  Найдено: ${found.length} студента`);
    for (const s of found.slice(0, 3)) {
        console.log(`  id=${s.id}, name=${s.name}`);
    }

    console.log('\n=== Статистика ===');
    const stats = await dao.getStats();
    console.log(`Всего студентов:   ${stats.total}`);
    console.log(`Средний балл:      ${Number(stats.avgGrade).toFixed(2)}`);
    console.log(`Минимальная оценка: ${Number(stats.minGrade).toFixed(2)}`);
    console.log(`Максимальная оценка: ${Number(stats.maxGrade).toFixed(2)}`);
    console.log('\nПо группам:');
    for (const g of stats.byGroup) {
        console.log(`  ${g.group_name}: ${g.count}`);
    }
    console.log('\nПо курсам:');
    for (const c of stats.byCourse) {
        console.log(`  ${c.course} курс: ${c.count}`);
    }
}

main()
    .catch((err) => {
        console.error('✗ Ошибка:', err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
