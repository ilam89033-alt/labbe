// Бизнес-логика работы со студентами (SQL скрыт внутри сервиса).
const pool = require('../config/db');
const { validateStudent } = require('../models/student');

function badRequest(message) {
    const err = new Error(message);
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    return err;
}

function notFound(message = 'Студент не найден') {
    const err = new Error(message);
    err.status = 404;
    err.code = 'NOT_FOUND';
    return err;
}

async function listStudents(query = {}) {
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);
    const offset = Math.max(Number(query.offset) || 0, 0);

    const where = [];
    const params = [];
    if (query.group_name) {
        where.push('group_name = ?');
        params.push(query.group_name);
    }
    if (query.course) {
        where.push('course = ?');
        params.push(Number(query.course));
    }
    if (query.grade_min !== undefined) {
        where.push('grade >= ?');
        params.push(Number(query.grade_min));
    }
    if (query.grade_max !== undefined) {
        where.push('grade <= ?');
        params.push(Number(query.grade_max));
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const sortMap = {
        name: 'name ASC',
        name_desc: 'name DESC',
        grade: 'grade ASC',
        grade_desc: 'grade DESC',
        created: 'created_at DESC'
    };
    const orderSql = sortMap[query.sort] || 'id ASC';

    const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM students ${whereSql}`,
        params
    );
    const [rows] = await pool.query(
        `SELECT id, name, group_name, course, grade, created_at FROM students ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );

    const pages = Math.max(1, Math.ceil(total / limit));
    return {
        data: rows,
        pagination: { total, limit, offset, page: Math.floor(offset / limit) + 1, pages }
    };
}

async function getStudent(id) {
    const [rows] = await pool.execute(
        'SELECT id, name, group_name, course, grade, created_at FROM students WHERE id = ?',
        [id]
    );
    if (!rows.length) throw notFound();
    return rows[0];
}

async function createStudent(data) {
    const v = validateStudent(data);
    const [res] = await pool.execute(
        'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
        [v.name, v.group_name, v.course, v.grade ?? null]
    );
    return getStudent(res.insertId);
}

async function updateStudent(id, data) {
    const v = validateStudent(data, { partial: true });
    const fields = [];
    const params = [];
    for (const [key, value] of Object.entries(v)) {
        fields.push(`${key} = ?`);
        params.push(value);
    }
    if (!fields.length) throw badRequest('Нет полей для обновления');
    params.push(id);

    const [res] = await pool.execute(
        `UPDATE students SET ${fields.join(', ')} WHERE id = ?`,
        params
    );
    if (res.affectedRows === 0) throw notFound();
    return getStudent(id);
}

async function deleteStudent(id) {
    const [res] = await pool.execute('DELETE FROM students WHERE id = ?', [id]);
    if (res.affectedRows === 0) throw notFound();
    return { deleted: res.affectedRows };
}

async function getStats() {
    const [[summary]] = await pool.query(
        'SELECT COUNT(*) AS total, AVG(grade) AS averageGrade, MIN(grade) AS minGrade, MAX(grade) AS maxGrade FROM students'
    );
    const [groupRows] = await pool.query(
        'SELECT group_name, COUNT(*) AS count FROM students GROUP BY group_name ORDER BY group_name'
    );
    const [courseRows] = await pool.query(
        'SELECT course, COUNT(*) AS count FROM students GROUP BY course ORDER BY course'
    );

    const byGroup = {};
    for (const row of groupRows) byGroup[row.group_name] = row.count;
    const byCourse = {};
    for (const row of courseRows) byCourse[row.course] = row.count;

    return {
        total: summary.total,
        averageGrade: summary.averageGrade === null ? null : Number(Number(summary.averageGrade).toFixed(2)),
        minGrade: summary.minGrade === null ? null : Number(summary.minGrade),
        maxGrade: summary.maxGrade === null ? null : Number(summary.maxGrade),
        byGroup,
        byCourse
    };
}

// Массовое создание в транзакции: при ошибке одного INSERT откатываются все.
async function createBatch(items) {
    if (!Array.isArray(items) || items.length === 0) {
        throw badRequest('Ожидается непустой массив студентов');
    }
    const validated = items.map((item) => {
        const v = validateStudent(item);
        if (item.id !== undefined) {
            const id = Number(item.id);
            if (!Number.isInteger(id) || id < 1) throw badRequest('id: положительное целое');
            v.id = id;
        }
        return v;
    });

    const { instrumentConnection } = require('../config/db');
    const metrics = require('../metrics');
    const connection = instrumentConnection(await pool.getConnection());
    try {
        metrics.record('BEGIN TRANSACTION', 0, false);
        await connection.beginTransaction();
        let created = 0;
        for (const v of validated) {
            const [res] = v.id === undefined
                ? await connection.execute(
                    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
                    [v.name, v.group_name, v.course, v.grade ?? null]
                )
                : await connection.execute(
                    'INSERT INTO students (id, name, group_name, course, grade) VALUES (?, ?, ?, ?, ?)',
                    [v.id, v.name, v.group_name, v.course, v.grade ?? null]
                );
            created += res.affectedRows;
        }
        await connection.commit();
        metrics.record('COMMIT', 0, false);
        return { created, transaction: 'committed' };
    } catch (err) {
        await connection.rollback();
        metrics.record('ROLLBACK', 0, true);
        err.message = `${err.message} (транзакция откачена)`;
        throw err;
    } finally {
        connection.release();
    }
}

module.exports = {
    listStudents,
    getStudent,
    createStudent,
    updateStudent,
    deleteStudent,
    getStats,
    createBatch
};
