// Бизнес-логика работы с группами.
const pool = require('../config/db');
const { GROUP_PATTERN } = require('../models/student');

function badRequest(message) {
    const err = new Error(message);
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    return err;
}

function notFound(message = 'Группа не найдена') {
    const err = new Error(message);
    err.status = 404;
    err.code = 'NOT_FOUND';
    return err;
}

async function listGroups() {
    const [rows] = await pool.query('SELECT id, name, created_at FROM `groups` ORDER BY id');
    return rows;
}

async function createGroup(data) {
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    if (!GROUP_PATTERN.test(name)) throw badRequest('name: формат ББМО-XX-XX');
    const [res] = await pool.execute('INSERT INTO `groups` (name) VALUES (?)', [name]);
    const [rows] = await pool.execute('SELECT id, name, created_at FROM `groups` WHERE id = ?', [res.insertId]);
    return rows[0];
}

async function studentsByGroup(id) {
    const [groups] = await pool.execute('SELECT id, name FROM `groups` WHERE id = ?', [id]);
    if (!groups.length) throw notFound();
    const group = groups[0];
    const [students] = await pool.execute(
        'SELECT id, name, group_name, course, grade FROM students WHERE group_name = ? ORDER BY name',
        [group.name]
    );
    return { group, students, total: students.length };
}

module.exports = { listGroups, createGroup, studentsByGroup };
