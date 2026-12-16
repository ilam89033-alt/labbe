// Метрики БД и журнал SQL-запросов.
const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, 'logs');
fs.mkdirSync(LOG_DIR, { recursive: true });
const SQL_LOG = path.join(LOG_DIR, 'sql.log');

const state = {
    queries: 0,
    totalTime: 0,
    errors: 0
};

const pad = (n) => String(n).padStart(2, '0');

function stamp() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
        `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function record(sql, ms, isError) {
    state.queries += 1;
    state.totalTime += ms;
    if (isError) state.errors += 1;

    const short = String(sql).replace(/\s+/g, ' ').trim();
    const shown = short.length > 200 ? `${short.slice(0, 200)}…` : short;
    const line = `[${stamp()}] ${shown} (${ms.toFixed(1)}ms)${isError ? ' [ERROR]' : ''}`;
    fs.appendFileSync(SQL_LOG, line + '\n');
}

function snapshot() {
    const cache = require('./cache');
    const cacheStats = cache.stats();
    return {
        queries: state.queries,
        avgTime: state.queries ? Number((state.totalTime / state.queries).toFixed(2)) : 0,
        errors: state.errors,
        cacheHitRate: cacheStats.hitRate
    };
}

module.exports = { record, snapshot, SQL_LOG };
