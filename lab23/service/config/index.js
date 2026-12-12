// Конфигурация сервиса: переменные окружения.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

module.exports = {
    port: Number(process.env.PORT || 3000),
    wsPort: Number(process.env.WS_PORT || 3001),
    mongo: {
        uri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017',
        dbName: process.env.MONGO_DB || 'bbmo_01_23'
    },
    cacheTtl: 60 * 1000
};
