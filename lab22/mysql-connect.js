// Задание 1: установка соединения с MySQL и простой SELECT-запрос.
// Демонстрация одиночного соединения (createConnection) и пула (createPool).
const mysql = require('mysql2/promise');
const { config, createPool, describeError } = require('./lib/db');

// Одиночное соединение: одно TCP-соединение, закрывается после запроса.
async function singleConnection() {
    console.log('=== Одиночное соединение ===');
    const connection = await mysql.createConnection(config);
    try {
        const [rows] = await connection.query(
            'SELECT VERSION() AS version, DATABASE() AS db, CURRENT_USER() AS user'
        );
        const info = rows[0];
        console.log('✓ Подключение установлено');
        console.log(`Версия MySQL: ${info.version}`);
        console.log(`Текущая БД: ${info.db}`);
        console.log(`Пользователь: ${info.user}`);
    } finally {
        await connection.end();
        console.log('✗ Соединение закрыто');
    }
}

// Пул соединений: 10 соединений, соединение возвращается в пул автоматически.
async function poolConnection() {
    console.log('=== Пул соединений ===');
    const pool = createPool();
    try {
        const [rows] = await pool.query(
            'SELECT VERSION() AS version, DATABASE() AS db, CURRENT_USER() AS user'
        );
        const info = rows[0];
        console.log(`✓ Пул создан (лимит: ${pool.pool.config.connectionLimit})`);
        console.log(`Версия MySQL: ${info.version}`);
        console.log(`Текущая БД: ${info.db}`);
        console.log(`Пользователь: ${info.user}`);
        console.log('✓ Пул готов к работе (соединение возвращено в пул)');
    } finally {
        await pool.end();
    }
}

// Обработка ошибок подключения: ECONNREFUSED и ER_ACCESS_DENIED_ERROR.
async function connectionErrors() {
    console.log('=== Ошибки подключения ===');

    try {
        await mysql.createConnection({ ...config, host: '127.0.0.1', port: 9999 });
    } catch (err) {
        const { code, hint } = describeError(err);
        console.log(`[${code}] Сервер недоступен: 127.0.0.1:9999`);
        console.log(`  ${hint}`);
    }

    try {
        await mysql.createConnection({ ...config, password: 'wrong-password' });
    } catch (err) {
        const { code, hint } = describeError(err);
        console.log(`[${code}] Неверный пароль для пользователя ${config.user}`);
        console.log(`  ${hint}`);
    }
}

(async () => {
    await singleConnection();
    console.log();
    await poolConnection();
    console.log();
    await connectionErrors();
})().catch((err) => {
    const { code, hint, message } = describeError(err);
    console.error(`✗ [${code}] ${hint}`);
    console.error(`  ${message}`);
    process.exitCode = 1;
});
