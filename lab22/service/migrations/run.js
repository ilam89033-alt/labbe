// Применение и откат миграций: node service/migrations/run.js up|down
// (или npm run migrate / npm run migrate:rollback из папки lab22).
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

const DIR = __dirname;

function files() {
    return fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
}

function splitSql(text) {
    const lines = text.split(/\r?\n/);
    const idx = lines.findIndex((line) => /^--\s*down/i.test(line.trim()));
    const upPart = idx === -1 ? text : lines.slice(0, idx).join('\n');
    const downPart = idx === -1 ? '' : lines.slice(idx + 1).join('\n');
    const statements = (part) => part.split(';').map((s) => s.trim()).filter(Boolean);
    return { up: statements(upPart), down: statements(downPart) };
}

async function ensureTable() {
    await pool.query(`CREATE TABLE IF NOT EXISTS migrations (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`);
}

async function up({ silent = false } = {}) {
    await ensureTable();
    const [rows] = await pool.query('SELECT name FROM migrations');
    const applied = new Set(rows.map((r) => r.name));
    let count = 0;

    for (const file of files()) {
        if (applied.has(file)) continue;
        const { up: statements } = splitSql(fs.readFileSync(path.join(DIR, file), 'utf8'));
        for (const sql of statements) await pool.query(sql);
        await pool.query('INSERT INTO migrations (name) VALUES (?)', [file]);
        count += 1;
        if (!silent) console.log(`  ✓ ${file}`);
    }

    const [[total]] = await pool.query('SELECT COUNT(*) AS n FROM migrations');
    if (!silent) {
        console.log(count ? `Применено миграций: ${count}` : 'Новых миграций нет');
        console.log(`Всего применено: ${total.n}`);
    }
    return { appliedNow: count, total: total.n };
}

async function down({ silent = false } = {}) {
    await ensureTable();
    const [rows] = await pool.query('SELECT name FROM migrations ORDER BY id DESC LIMIT 1');
    if (!rows.length) {
        if (!silent) console.log('Нет применённых миграций для отката');
        return { rolledBack: null };
    }

    const file = rows[0].name;
    const { down: statements } = splitSql(fs.readFileSync(path.join(DIR, file), 'utf8'));
    if (!statements.length) throw new Error(`В миграции ${file} нет секции -- down`);
    for (const sql of statements) await pool.query(sql);
    await pool.query('DELETE FROM migrations WHERE name = ?', [file]);
    if (!silent) console.log(`Откатана миграция: ${file}`);
    return { rolledBack: file };
}

async function main() {
    const command = process.argv[2] || 'up';
    try {
        if (command === 'up') await up();
        else if (command === 'down') await down();
        else throw new Error(`Неизвестная команда: ${command}`);
    } catch (err) {
        console.error('✗ Ошибка миграции:', err.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

if (require.main === module) main();

module.exports = { up, down };
