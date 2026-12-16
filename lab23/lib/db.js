// Общие настройки подключения к MongoDB и разбор ошибок.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { MongoClient, ObjectId } = require('mongodb');

const config = {
    uri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017',
    dbName: process.env.MONGO_DB || 'bbmo_01_23'
};

// Небольшой heartbeat для наглядной демонстрации событий.
const clientOptions = {
    serverSelectionTimeoutMS: 5000,
    heartbeatFrequencyMS: 2000
};

const ERROR_HINTS = {
    ECONNREFUSED: 'Сервер MongoDB недоступен (соединение отклонено)',
    ETIMEDOUT: 'Истекло время ожидания подключения',
    ENOTFOUND: 'Хост не найден (проверьте URI)',
    MongoServerSelectionError: 'Не удалось выбрать сервер MongoDB (проверьте URI и доступность)',
    MongoNetworkError: 'Сетевая ошибка MongoDB',
    MongoTimeoutError: 'Истекло время ожидания ответа MongoDB',
    MongoServerError: 'Ошибка сервера MongoDB'
};

function describeError(err) {
    const causeCode = err && err.cause ? err.cause.code || err.cause.name : '';
    const code = causeCode || (err && (err.code || err.name)) || 'UNKNOWN';
    const hint = ERROR_HINTS[code] || ERROR_HINTS[err && err.name] || 'Неизвестная ошибка';
    return { code, hint, message: err ? err.message : '' };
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = { config, clientOptions, describeError, forceGc, sleep, MongoClient, ObjectId };
