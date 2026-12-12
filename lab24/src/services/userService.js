// Бизнес-логика работы с пользователями.
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const mail = require('./mailService');
const events = require('../events');
const { ConflictError, ForbiddenError } = require('../errors');

const log = (message) => console.log(`[SERVICE] ${message}`);

async function listUsers(options) {
    log('Получение списка пользователей');
    return User.findAll(options);
}

async function getUser(id) {
    log(`Поиск пользователя по id: ${id}`);
    return User.findById(id);
}

async function createUser(data) {
    log(`Создание пользователя: ${data.email}`);
    log('Проверка уникальности email');
    const existing = await User.findByEmail(data.email);
    if (existing) throw new ConflictError('Email already exists');

    const { password, ...payload } = data;
    const extra = {};
    if (password) {
        log('Хэширование пароля (bcrypt, 10 раундов)');
        extra.password_hash = await bcrypt.hash(password, 10);
    }
    log('Сохранение пользователя');
    const user = await User.create(payload, extra);
    mail.send(user.email, 'Добро пожаловать', `Пользователь ${user.name} создан`);
    events.emit('user:created', user);
    return user;
}

async function updateUser(id, data, requester) {
    log(`Обновление пользователя: ${id}`);
    const current = await User.findById(id);
    if (requester && requester.role !== 'admin' && String(requester.userId) !== String(id)) {
        throw new ForbiddenError('Forbidden: admin role or owner required');
    }
    if (data.email && data.email !== current.email) {
        log('Проверка уникальности email');
        const existing = await User.findByEmail(data.email);
        if (existing) throw new ConflictError('Email already exists');
    }
    const { password, ...payload } = data;
    const extra = {};
    if (password) {
        log('Хэширование пароля (bcrypt, 10 раундов)');
        extra.password_hash = await bcrypt.hash(password, 10);
    }
    const user = await User.update(id, payload, extra);
    events.emit('user:updated', user);
    return user;
}

async function deleteUser(id, { hard = false } = {}) {
    log(`Удаление пользователя: ${id}`);
    const result = await User.delete(id, { hard });
    events.emit('user:deleted', { _id: id });
    return result;
}

async function searchUsers(query, options = {}) {
    log(`Поиск пользователей: ${query}`);
    const result = await User.findAll({ ...options, search: query, limit: options.limit || 20 });
    return { found: result.data.length, data: result.data };
}

async function getStats() {
    log('Статистика пользователей (агрегация)');
    return User.stats();
}

async function exportCsv() {
    log('Экспорт пользователей в CSV');
    const users = await User.exportAll();
    const header = ['_id', 'name', 'email', 'group_name', 'age', 'course', 'role', 'created_at'];
    const escape = (value) => {
        if (value === null || value === undefined) return '';
        const text = String(value);
        return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const lines = [header.join(',')];
    for (const user of users) {
        lines.push(header.map((field) => escape(user[field])).join(','));
    }
    return lines.join('\n');
}

module.exports = {
    listUsers,
    getUser,
    createUser,
    updateUser,
    deleteUser,
    searchUsers,
    getStats,
    exportCsv
};
