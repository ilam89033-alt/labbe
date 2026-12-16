// Задание 3: категории ошибок MySQL, обработка ошибок пула, потоковые
// запросы, сравнение памяти и транзакции.
const { createPool, config, describeError, forceGc } = require('./lib/db');
const mysql = require('mysql2/promise');

const pool = createPool();
const TOTAL = 100000;

// ---------- 1. Категории ошибок ----------
async function demoErrors() {
    console.log('=== Демонстрация ошибок ===');

    // Сетевая ошибка: сервер недоступен.
    try {
        await mysql.createConnection({ ...config, host: '127.0.0.1', port: 9999 });
    } catch (err) {
        const { code } = describeError(err);
        console.log(`[${code}] Сервер недоступен: 127.0.0.1:9999`);
    }

    // Аутентификация: неверный пароль.
    try {
        await mysql.createConnection({ ...config, password: 'wrong-password' });
    } catch (err) {
        const { code } = describeError(err);
        console.log(`[${code}] Неверный пароль для пользователя ${config.user}`);
    }

    // Синтаксис SQL.
    try {
        await pool.query('SELECT * FRM students');
    } catch (err) {
        const { code } = describeError(err);
        console.log(`[${code}] Синтаксическая ошибка: SELECT * FRM students`);
    }

    // Вспомогательные таблицы для конфликтов и ограничений.
    await pool.query('DROP TABLE IF EXISTS error_child');
    await pool.query('DROP TABLE IF EXISTS error_parent');
    await pool.query('DROP TABLE IF EXISTS error_demo');
    await pool.query(`CREATE TABLE error_demo (
        id INT PRIMARY KEY,
        name VARCHAR(50) NOT NULL,
        UNIQUE KEY uq_name (name)
    ) ENGINE=InnoDB`);
    await pool.query("INSERT INTO error_demo (id, name) VALUES (1, 'Иван')");

    // Конфликт: дублирование уникального ключа.
    try {
        await pool.query("INSERT INTO error_demo (id, name) VALUES (1, 'Петр')");
    } catch (err) {
        const { code } = describeError(err);
        console.log(`[${code}] Дублирование ключа: id=1`);
    }

    // Ограничение: NULL в NOT NULL.
    try {
        await pool.query('INSERT INTO error_demo (id, name) VALUES (2, NULL)');
    } catch (err) {
        const { code } = describeError(err);
        console.log(`[${code}] NULL в NOT NULL столбце: name`);
    }

    // Ограничение: нарушение внешнего ключа.
    await pool.query('CREATE TABLE error_parent (id INT PRIMARY KEY) ENGINE=InnoDB');
    await pool.query(`CREATE TABLE error_child (
        id INT PRIMARY KEY,
        parent_id INT NOT NULL,
        CONSTRAINT fk_parent FOREIGN KEY (parent_id) REFERENCES error_parent(id)
    ) ENGINE=InnoDB`);
    try {
        await pool.query('INSERT INTO error_child (id, parent_id) VALUES (1, 999)');
    } catch (err) {
        const { code } = describeError(err);
        console.log(`[${code}] Нарушение внешнего ключа: parent_id=999`);
    }
}

// ---------- 2. Ошибки пула ----------
async function demoPoolErrors() {
    console.log('\n=== Обработка ошибок пула ===');

    let current = createPool();
    const attach = (p) => {
        p.on('error', (err) => {
            console.log(`[POOL ERROR] ${err.code}: ${err.message}`);
            if (['PROTOCOL_CONNECTION_LOST', 'ECONNREFUSED', 'ETIMEDOUT'].includes(err.code)) {
                console.log('[POOL] Пересоздание пула...');
                const old = current;
                current = createPool();
                attach(current);
                old.end().catch(() => {});
            }
        });
    };
    attach(current);

    // Симуляция критической ошибки, чтобы показать работу слушателя error.
    const simulated = Object.assign(new Error('Connection lost'), { code: 'PROTOCOL_CONNECTION_LOST' });
    current.emit('error', simulated);
    await new Promise((resolve) => setTimeout(resolve, 200));

    const [rows] = await current.query('SELECT 1 AS ok');
    console.log(`[POOL] Пул пересоздан и работает: SELECT 1 -> ${rows[0].ok}`);
    await current.end();
}

// ---------- 3. Потоковые запросы ----------
async function streamDemo() {
    console.log('\n=== Потоковое чтение ===');

    await pool.query('DROP TABLE IF EXISTS big_data');
    await pool.query(`CREATE TABLE big_data (
        id INT PRIMARY KEY AUTO_INCREMENT,
        num INT NOT NULL,
        payload VARCHAR(500) NOT NULL
    ) ENGINE=InnoDB`);

    const startedInsert = Date.now();
    for (let start = 0; start < TOTAL; start += 1000) {
        const values = [];
        for (let i = start; i < Math.min(start + 1000, TOTAL); i += 1) {
            values.push([i + 1, `payload-${i + 1}-${'x'.repeat(400)}`]);
        }
        await pool.query('INSERT INTO big_data (num, payload) VALUES ?', [values]);
    }
    console.log(`✓ Сгенерировано ${TOTAL} записей в big_data за ${((Date.now() - startedInsert) / 1000).toFixed(1)} сек`);
    console.log(`Чтение ${TOTAL} записей...`);

    forceGc();
    const heapBefore = process.memoryUsage().heapUsed;
    let peak = heapBefore;
    let count = 0;
    const started = Date.now();

    await new Promise((resolve, reject) => {
        const stream = pool.pool.query('SELECT * FROM big_data').stream();
        stream.on('data', () => {
            count += 1;
            if (count % 20000 === 0) {
                peak = Math.max(peak, process.memoryUsage().heapUsed);
                console.log(`[STREAM] Получено: ${count} (${Math.round((count / TOTAL) * 100)}%)`);
            }
        });
        stream.on('end', resolve);
        stream.on('error', reject);
    });

    peak = Math.max(peak, process.memoryUsage().heapUsed);
    console.log(`✓ Обработано за ${((Date.now() - started) / 1000).toFixed(1)} сек`);
    console.log(`Пик памяти (stream): ${((peak - heapBefore) / 1024 / 1024).toFixed(1)} МБ`);

    // ---------- 4. Сравнение памяти ----------
    console.log('\n=== Сравнение памяти ===');
    forceGc();
    const before = process.memoryUsage().heapUsed;
    const [rows] = await pool.query('SELECT * FROM big_data');
    const after = process.memoryUsage().heapUsed;
    console.log(`SELECT целиком: строк ${rows.length}, память ${((after - before) / 1024 / 1024).toFixed(1)} МБ`);
    console.log(`Stream: пик ${((peak - heapBefore) / 1024 / 1024).toFixed(1)} МБ`);
    console.log('Вывод: stream читает по кускам и не держит весь результат в памяти.');
}

// ---------- 5. Транзакции ----------
async function transactionOk() {
    console.log('\n=== Транзакция: успех ===');
    await pool.query('DROP TABLE IF EXISTS accounts');
    await pool.query(`CREATE TABLE accounts (
        id INT PRIMARY KEY,
        owner VARCHAR(50) NOT NULL,
        balance DECIMAL(10,2) NOT NULL
    ) ENGINE=InnoDB`);
    await pool.query("INSERT INTO accounts VALUES (1, 'Иван', 1000), (2, 'Мария', 1000)");

    const connection = await pool.getConnection();
    try {
        console.log('Начало транзакции');
        await connection.beginTransaction();
        await connection.execute('UPDATE accounts SET balance = balance - ? WHERE id = ?', [200, 1]);
        console.log('✓ UPDATE 1 выполнен (списано 200)');
        await connection.execute('UPDATE accounts SET balance = balance + ? WHERE id = ?', [200, 2]);
        console.log('✓ UPDATE 2 выполнен (зачислено 200)');
        await connection.commit();
        console.log('✓ COMMIT');
    } catch (err) {
        await connection.rollback();
        console.log(`✗ Ошибка: ${err.code}, выполнен ROLLBACK`);
    } finally {
        connection.release();
        console.log('Соединение возвращено в пул');
    }

    const [rows] = await pool.query('SELECT * FROM accounts ORDER BY id');
    console.log(`Итог: ${rows.map((r) => `${r.id}:${r.owner}=${Number(r.balance).toFixed(2)}`).join(', ')}`);
}

async function transactionRollback() {
    console.log('\n=== Транзакция: откат ===');
    const connection = await pool.getConnection();
    try {
        console.log('Начало транзакции');
        await connection.beginTransaction();
        await connection.execute("INSERT INTO accounts (id, owner, balance) VALUES (3, 'Петр', 500)");
        console.log('✓ INSERT 1 выполнен (id=3)');
        await connection.execute("INSERT INTO accounts (id, owner, balance) VALUES (4, 'Анна', 700)");
        console.log('✓ INSERT 2 выполнен (id=4)');
        await connection.execute("INSERT INTO accounts (id, owner, balance) VALUES (1, 'Дубликат', 0)");
        console.log('✓ INSERT 3 выполнен (id=1)');
        await connection.commit();
    } catch (err) {
        console.log(`✗ INSERT 3 не выполнен (${err.code})`);
        await connection.rollback();
        console.log('Rollback выполнен');
    } finally {
        connection.release();
        console.log('Соединение возвращено в пул');
    }

    const [rows] = await pool.query('SELECT * FROM accounts ORDER BY id');
    console.log(`Итог: ${rows.map((r) => `${r.id}:${r.owner}`).join(', ')} — записи 3 и 4 отсутствуют`);
}

(async () => {
    await demoErrors();
    await demoPoolErrors();
    await streamDemo();
    await transactionOk();
    await transactionRollback();
})()
    .catch((err) => {
        const { code, hint, message } = describeError(err);
        console.error(`✗ [${code}] ${hint}`);
        console.error(`  ${message}`);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
