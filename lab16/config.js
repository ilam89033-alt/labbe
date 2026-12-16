// Общие константы лабораторной работы № 16.

const path = require('path');

// Порт по умолчанию — 3000 (можно переопределить переменной окружения PORT).
const PORT = Number(process.env.PORT) || 3000;

// Данные студента и группы.
const GROUP = 'ББМО-01-23';
const STUDENT = 'Матусевич Илья Михайлович';
const CONTACTS = {
    email: 'ilam89033@gmail.com',
    github: 'https://github.com/ilam89033-alt'
};

// Настройки JWT.
const JWT_SECRET = process.env.JWT_SECRET || 'lab16-library-secret-key-change-me';
const JWT_EXPIRES_IN = '1h';

// Ограничение скорости запросов: 100 запросов в минуту с одного IP.
const RATE_LIMIT = {
    windowMs: 60 * 1000,
    max: 100
};

// Время жизни кэша GET-ответов: 5 минут.
const CACHE_TTL_MS = 5 * 60 * 1000;

// Директория для логов.
const LOG_DIR = path.join(__dirname, 'logs');

// Группа используется как зерно генератора тестовых данных.
const SEED_GROUP = GROUP;

module.exports = {
    PORT,
    GROUP,
    STUDENT,
    CONTACTS,
    JWT_SECRET,
    JWT_EXPIRES_IN,
    RATE_LIMIT,
    CACHE_TTL_MS,
    LOG_DIR,
    SEED_GROUP
};
