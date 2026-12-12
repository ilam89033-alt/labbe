// Общие настройки подключения к MySQL/MariaDB и разбор ошибок.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mysql = require('mysql2/promise');

// Параметры подключения берутся из переменных окружения (.env).
const config = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'student',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'bbmo_01_23',
    charset: 'utf8mb4'
};

// Человекочитаемые подсказки для кодов ошибок MySQL.
const ERROR_HINTS = {
    ECONNREFUSED: 'Сервер MySQL недоступен (соединение отклонено)',
    ETIMEDOUT: 'Истекло время ожидания подключения',
    PROTOCOL_CONNECTION_LOST: 'Соединение с сервером потеряно',
    ER_ACCESS_DENIED_ERROR: 'Неверный пользователь или пароль',
    ER_PARSE_ERROR: 'Синтаксическая ошибка SQL',
    ER_DUP_ENTRY: 'Дублирование значения уникального ключа',
    ER_NO_REFERENCED_ROW: 'Нарушение внешнего ключа: нет ссылающейся записи',
    ER_NO_REFERENCED_ROW_2: 'Нарушение внешнего ключа: нет ссылающейся записи',
    ER_ROW_IS_REFERENCED: 'Запись используется по внешнему ключу',
    ER_BAD_NULL_ERROR: 'Попытка записать NULL в NOT NULL столбец',
    ER_UNKNOWN_TABLE: 'Таблица не существует',
    ER_BAD_DB_ERROR: 'База данных не существует',
    ER_CON_COUNT_ERROR: 'Слишком много соединений'
};

function describeError(err) {
    const code = err && err.code ? err.code : 'UNKNOWN';
    const hint = ERROR_HINTS[code] || 'Неизвестная ошибка';
    return { code, hint, message: err ? err.message : '' };
}

// Пул соединений: по умолчанию 10 соединений.
function createPool(overrides = {}) {
    return mysql.createPool({
        ...config,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        decimalNumbers: true,
        dateStrings: true,
        ...overrides
    });
}

// Освобождение памяти перед измерением (если доступен gc).
function forceGc() {
    try {
        const v8 = require('v8');
        const vm = require('vm');
        v8.setFlagsFromString('--expose_gc');
        const gc = vm.runInNewContext('gc');
        gc();
        return true;
    } catch (err) {
        return false;
    }
}

module.exports = { config, createPool, describeError, forceGc, mysql };
