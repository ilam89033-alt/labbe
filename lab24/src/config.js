// Конфигурация приложения из переменных окружения.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

module.exports = {
    port: Number(process.env.PORT || 3000),
    group: process.env.GROUP || 'ББМО-01-23',
    mongo: {
        uri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017',
        dbName: process.env.MONGO_DB || 'bbmo_01_23'
    },
    jwt: {
        secret: process.env.JWT_SECRET || 'dev-access-secret',
        refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
        accessTtl: process.env.ACCESS_TOKEN_TTL || '15m',
        refreshTtl: process.env.REFRESH_TOKEN_TTL || '7d'
    },
    corsOrigins: (process.env.CORS_ORIGINS || '')
        .split(',').map((s) => s.trim()).filter(Boolean),
    rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 100)
};
