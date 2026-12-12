// Конфигурация сервиса: переменные окружения и параметры БД.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

module.exports = {
    port: Number(process.env.PORT || 3000),
    db: {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'student',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'bbmo_01_23',
        charset: 'utf8mb4',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        decimalNumbers: true,
        dateStrings: true
    },
    cacheTtl: 60 * 1000
};
