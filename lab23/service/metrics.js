// Метрики операций MongoDB и журнал запросов.
const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, 'logs');
fs.mkdirSync(LOG_DIR, { recursive: true });
const LOG_FILE = path.join(LOG_DIR, 'mongodb.log');

const state = { operations: 0, totalTime: 0, errors: 0 };

const pad = (n) => String(n).padStart(2, '0');
function stamp() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
        `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function record(operation, ms, isError) {
    state.operations += 1;
    state.totalTime += ms;
    if (isError) state.errors += 1;

    const line = `[${stamp()}] ${operation} (${ms.toFixed(1)}ms)${isError ? ' [ERROR]' : ''}`;
    fs.appendFileSync(LOG_FILE, line + '\n');
}

function snapshot() {
    const cache = require('./cache');
    const cacheStats = cache.stats();
    return {
        queries: state.operations,
        avgTime: state.operations ? Number((state.totalTime / state.operations).toFixed(2)) : 0,
        errors: state.errors,
        cacheHitRate: cacheStats.hitRate
    };
}

module.exports = { record, snapshot, LOG_FILE };
