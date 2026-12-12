// Внедрение пула соединений в ctx.db.
const pool = require('../config/db');

module.exports = async (ctx, next) => {
    ctx.db = pool;
    // Пул сам возвращает соединения; для транзакций release() вызывается в finally.
    await next();
};
