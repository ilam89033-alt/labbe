// Пул соединений MySQL с логированием SQL и сбором метрик.
const mysql = require('mysql2/promise');
const config = require('./index');
const metrics = require('../metrics');

const pool = mysql.createPool(config.db);

function sqlText(args) {
    const [sql, params] = args;
    if (typeof sql !== 'string') return '(query)';
    try {
        return params === undefined ? sql : mysql.format(sql, params);
    } catch (err) {
        return sql;
    }
}

function wrap(target) {
    for (const method of ['query', 'execute']) {
        const original = target[method].bind(target);
        target[method] = async (...args) => {
            const started = Date.now();
            try {
                const result = await original(...args);
                metrics.record(sqlText(args), Date.now() - started, false);
                return result;
            } catch (err) {
                metrics.record(sqlText(args), Date.now() - started, true);
                throw err;
            }
        };
    }
    return target;
}

// Транзакционные соединения тоже логируются.
function instrumentConnection(connection) {
    return wrap(connection);
}

wrap(pool);

module.exports = pool;
module.exports.instrumentConnection = instrumentConnection;
